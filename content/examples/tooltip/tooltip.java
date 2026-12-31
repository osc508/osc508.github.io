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

class Repository {
    /** A button, with its tooltip and what it says when it's done. */
    record Button(String label, String tooltip, String done) {}

    static final List<Button> BUTTONS =
            List.of(
                    new Button("Fetch", "Gets new commits, but leaves your files alone", "Fetched"),
                    new Button("Pull", "Gets new commits and adds them to your branch", "Pulled"),
                    new Button("Push", "Sends your commits to the server", "Pushed"));

    static int focus = 0;
    static boolean isOpen = true; // whether the tooltip of the button with the focus is showing
    static String status = "";

    static final Client client =
            new Client("repository", Repository::write).onAction(Repository::onAction);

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
                onKey(data);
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
        var children = new ArrayList<Element>();
        for (var i = 0; i < BUTTONS.size(); i++) {
            var label = BUTTONS.get(i).label();
            var element =
                    new Element(Role.BUTTON, label)
                            .label(label)
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(left(i), 0, label.length() + 4, 1));
            children.add(element);
            if (isOpen && i == focus) {
                element.describedBy("tooltip");
                children.add(describeTooltip(BUTTONS.get(i).tooltip()));
            }
        }
        children.add(new Element(Role.STATUS, "status").value(status));
        var root = new Element(Role.GROUP, "root").label("Repository").children(children);
        return new Tree(root).focus(BUTTONS.get(focus).label()); // never the tooltip
    }

    static Element describeTooltip(String tooltip) {
        return new Element(Role.TOOLTIP, "tooltip")
                .label(tooltip)
                .actions(ActionName.DISMISS)
                .bounds(new Bounds(left(focus), 1, tooltip.length() + 4, 3));
    }

    // The column that a button starts in, and its tooltip too.
    static int left(int i) {
        return BUTTONS.subList(0, i).stream().mapToInt(button -> button.label().length() + 5).sum();
    }

    static void draw() {
        write("\u001b[H\u001b[J");
        for (var button : BUTTONS) {
            var highlight = button == BUTTONS.get(focus) ? "\u001b[7m" : "";
            write(highlight + "[ " + button.label() + " ]\u001b[0m ");
        }
        if (isOpen) {
            var tooltip = BUTTONS.get(focus).tooltip();
            var line = "─".repeat(tooltip.length() + 2);
            drawAt(left(focus), 1, "┌" + line + "┐");
            drawAt(left(focus), 2, "│ " + tooltip + " │");
            drawAt(left(focus), 3, "└" + line + "┘");
        }
        drawAt(0, 5, status);
        if (client.wanted()) client.publish(describe());
    }

    static void drawAt(int col, int row, String text) {
        write("\u001b[" + (row + 1) + ";" + (col + 1) + "H" + text);
    }

    static void move(int step) {
        focus = (focus + step + BUTTONS.size()) % BUTTONS.size();
        isOpen = true;
    }

    static void press(Button button) {
        status = button.done(); // a real program would run Git here
    }

    static void onKey(String key) {
        switch (key) {
            case "\t" -> move(1);
            case "\u001b[Z" -> move(-1); // Shift+Tab
            case "\u001b" -> isOpen = false; // Escape
            case " ", "\r" -> press(BUTTONS.get(focus));
        }
    }

    static void onAction(ActionRequest action) {
        if (action.name() == ActionName.DISMISS) isOpen = false;
        for (var button : BUTTONS) {
            if (button.label().equals(action.key())) press(button);
        }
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
