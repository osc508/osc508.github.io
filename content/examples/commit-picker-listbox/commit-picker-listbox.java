import io.github.osc508.ActionName;
import io.github.osc508.ActionRequest;
import io.github.osc508.Bounds;
import io.github.osc508.Client;
import io.github.osc508.Element;
import io.github.osc508.Role;
import io.github.osc508.Tree;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

class Commits {
    record Commit(String id, String author, String message) {}

    static final List<Commit> COMMITS =
            List.of(
                    new Commit("4e0e2c1", "Ada", "Fix login redirect"),
                    new Commit("c5ff174", "Sam", "Add dark mode"),
                    new Commit("91b3d07", "Ada", "Speed up search"),
                    new Commit("e27a6f5", "Kim", "Update the install guide"),
                    new Commit("0d48c9b", "Sam", "Remove unused icons"),
                    new Commit("7fa15e2", "Kim", "Sort invoices by date"),
                    new Commit("b60c83d", "Ada", "Handle empty passwords"),
                    new Commit("3c9e7a4", "Sam", "Translate the menu"),
                    new Commit("a8d2f16", "Kim", "Cache profile pictures"),
                    new Commit("5b71e0c", "Ada", "Create the project"));
    static final int ROWS = 5; // how many commits fit on the screen

    static int current = 0;
    static int top = 0; // the first commit on the screen
    static String status = "";

    static final Client client = new Client("commits", Commits::write).onAction(Commits::act);

    public static void main(String[] args) throws IOException, InterruptedException {
        stty("raw -echo");
        write("\u001b[?1049h\u001b[?25l"); // the alternate screen, without a cursor
        client.start();
        try {
            while (true) {
                draw();
                var data = read();
                if (client.feed(data)) continue; // a message from the terminal
                if (data.contains("\u0003")) break; // Ctrl+C
                switch (data) {
                    case "\u001b[A" -> move(current - 1); // Up
                    case "\u001b[B" -> move(current + 1); // Down
                    case "\u001b[H" -> move(0); // Home
                    case "\u001b[F" -> move(COMMITS.size() - 1); // End
                    case "\r" -> pick(); // Enter
                }
            }
        } finally {
            client.close(Duration.ZERO);
            while (!client.drained()) client.feed(read());
            write("\u001b[?25h\u001b[?1049l");
            stty("sane");
        }
    }

    // Describes the screen to screen readers. Runs after every frame.
    static Tree describe() {
        var options = new ArrayList<Element>();
        for (int i = top; i < top + ROWS; i++) { // only the commits on the screen
            var commit = COMMITS.get(i);
            options.add(
                    new Element(Role.OPTION, commit.id())
                            .label(commit.message())
                            .description(commit.author() + ", " + commit.id())
                            .selected(i == current)
                            .pos(i + 1)
                            .size(COMMITS.size())
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(0, i - top + 1, 44, 1)));
        }
        var root =
                new Element(Role.GROUP, "root")
                        .label("Commit picker")
                        .children(
                                new Element(Role.LISTBOX, "commits")
                                        .label("Commits")
                                        .children(options),
                                new Element(Role.STATUS, "status").value(status));
        return new Tree(root).focus(COMMITS.get(current).id());
    }

    static void draw() {
        write("\u001b[H\u001b[J┌─ Commits ────────────────────────────────┐\r\n");
        for (int i = top; i < top + ROWS; i++) {
            var commit = COMMITS.get(i);
            var marker = i == current ? ">" : " ";
            var message = String.format("%-26s", commit.message());
            write(
                    "│ "
                            + marker
                            + " "
                            + commit.id()
                            + " "
                            + commit.author()
                            + " "
                            + message
                            + " │\r\n");
        }
        write("└──────────────────────────────────────────┘\r\n");
        write(status);
        if (client.wanted()) client.publish(describe());
    }

    static void move(int to) {
        current = Math.max(0, Math.min(to, COMMITS.size() - 1));
        top = Math.max(current - ROWS + 1, Math.min(top, current)); // scrolls it into view
    }

    static void pick() {
        status = "Checked out " + COMMITS.get(current).id();
    }

    static void act(ActionRequest action) {
        move(COMMITS.stream().map(Commit::id).toList().indexOf(action.key()));
        pick();
    }

    static void write(String text) {
        System.out.print(text);
        System.out.flush();
    }

    static String read() throws IOException {
        var data = new byte[4096];
        return new String(data, 0, System.in.read(data), StandardCharsets.UTF_8);
    }

    // Changes the terminal's settings, so that each key arrives as soon as it's pressed. Java can't
    // do that itself, so this runs a command that Linux and macOS have.
    static void stty(String settings) throws IOException, InterruptedException {
        new ProcessBuilder(("stty " + settings).split(" ")).inheritIO().start().waitFor();
    }
}
