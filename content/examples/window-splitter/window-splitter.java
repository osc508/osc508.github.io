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

class Notes {
    static final List<String> NAMES = List.of("groceries.txt", "to-do.txt", "birthdays.txt");
    static final List<List<String>> LINES =
            List.of(
                    List.of("Oat milk and bread", "Tomatoes", "Dark chocolate"),
                    List.of("Water the plants", "Call Sam", "Book a train to Malmö"),
                    List.of("Kim, 4 March", "Ada, 19 June", "Sam, 2 November"));
    static final int TOTAL = 50; // columns for both panes
    static final int LEAST = 20; // percent for the left pane
    static final int MOST = 80;
    static final int STEP = 10;

    static int split = 40; // percent for the left pane
    static int current = 0;
    static boolean onSplitter = false; // whether the focus is there instead of in the list

    static final Client client = new Client("notes", Notes::write).onAction(Notes::act);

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
                press(data);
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
        var cols = TOTAL * split / 100;
        var options = new ArrayList<Element>();
        for (int i = 0; i < NAMES.size(); i++) {
            options.add(
                    new Element(Role.OPTION, NAMES.get(i))
                            // The whole name, even if the pane is too narrow for it.
                            .label(NAMES.get(i))
                            .selected(i == current)
                            .pos(i + 1)
                            .size(NAMES.size())
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(0, i, cols, 1)));
        }
        var files = new Element(Role.LISTBOX, "files").label("Files").children(options);
        var splitter =
                new Element(Role.SEPARATOR, "splitter")
                        .label("Files") // the pane that it makes wider
                        .num(split)
                        .min(LEAST)
                        .max(MOST)
                        .step(STEP)
                        .controls("files")
                        .actions(ActionName.INCREMENT, ActionName.DECREMENT)
                        .bounds(new Bounds(cols, 0, 1, NAMES.size()));
        var lines = new ArrayList<Element>();
        for (var line : LINES.get(current)) {
            lines.add(new Element(Role.TEXT, "line " + lines.size()).label(line));
        }
        var name = NAMES.get(current);
        var preview = new Element(Role.GROUP, "preview").label(name).children(lines);
        var root =
                new Element(Role.REGION, "root").label("Notes").children(files, splitter, preview);
        return new Tree(root).focus(onSplitter ? "splitter" : name);
    }

    static void draw() {
        write("\u001b[H\u001b[J");
        var cols = TOTAL * split / 100;
        for (int i = 0; i < NAMES.size(); i++) {
            var left = fit((i == current ? "> " : "  ") + NAMES.get(i), cols);
            var right = fit(LINES.get(current).get(i), TOTAL - cols);
            var style = i == current && !onSplitter ? "\u001b[7m" : "";
            var bar = onSplitter ? "\u001b[7m│" : "│";
            write(style + left + "\u001b[0m" + bar + "\u001b[0m " + right + "\r\n");
        }
        if (client.wanted()) client.publish(describe());
    }

    // Cuts the text off or adds spaces to it, so that it fills the pane.
    static String fit(String text, int cols) {
        return (text + " ".repeat(cols)).substring(0, cols);
    }

    static void resize(int to) {
        split = Math.clamp(to, LEAST, MOST);
    }

    static void press(String key) {
        if (key.equals("\t") || key.equals("\u001b[Z")) { // Tab and Shift+Tab
            onSplitter = !onSplitter;
        } else if (onSplitter) {
            switch (key) {
                case "\u001b[D" -> resize(split - STEP); // Left
                case "\u001b[C" -> resize(split + STEP); // Right
                case "\u001b[H" -> resize(LEAST); // Home
                case "\u001b[F" -> resize(MOST); // End
            }
        } else if (key.equals("\u001b[A")) { // Up
            current = Math.max(current - 1, 0);
        } else if (key.equals("\u001b[B")) { // Down
            current = Math.min(current + 1, NAMES.size() - 1);
        }
    }

    static void act(ActionRequest action) {
        if (action.name() == ActionName.INCREMENT) resize(split + STEP);
        else if (action.name() == ActionName.DECREMENT) resize(split - STEP);
        else current = NAMES.indexOf(action.key());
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
