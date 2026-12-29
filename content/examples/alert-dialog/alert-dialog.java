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

class History {
    static int commands = 42;
    static boolean opened = false;
    static String focus = "open";

    static final Client client = new Client("history", History::write).onAction(History::act);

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
                if (data.equals(" ") || data.equals("\r")) { // Space and Enter
                    press(focus);
                } else if (opened && data.equals("\u001b")) { // Escape
                    press("cancel");
                } else if (opened && (data.equals("\t") || data.equals("\u001b[Z"))) {
                    focus = focus.equals("cancel") ? "clear" : "cancel"; // Tab and Shift+Tab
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
        var root = new Element(Role.GROUP, "root").label("History");
        if (opened) {
            // Only the dialog, and not what's behind it.
            root.children(
                    new Element(Role.ALERT_DIALOG, "dialog")
                            .label("Clear history?")
                            .describedBy("message")
                            .actions(ActionName.DISMISS)
                            .bounds(new Bounds(2, 4, 30, 5))
                            .children(
                                    text("message", "You can't undo this.", 4, 5),
                                    button("cancel", "Cancel", 4, 7),
                                    button("clear", "Clear", 15, 7)));
        } else {
            root.children(
                    text("count", commands + " commands", 0, 0),
                    button("open", "Clear history", 0, 2));
        }
        return new Tree(root).focus(focus);
    }

    static Element text(String key, String label, int col, int row) {
        return new Element(Role.TEXT, key)
                .label(label)
                .bounds(new Bounds(col, row, label.length(), 1));
    }

    static Element button(String key, String label, int col, int row) {
        return new Element(Role.BUTTON, key)
                .label(label)
                .actions(ActionName.CLICK)
                .bounds(new Bounds(col, row, label.length() + 4, 1));
    }

    static void draw() {
        write("\u001b[H\u001b[J" + commands + " commands");
        drawButton("open", "Clear history", 0, 2);
        if (opened) {
            write("\u001b[5;3H┌─ Clear history? ───────────┐");
            write("\u001b[6;3H│ You can't undo this.       │");
            write("\u001b[7;3H│                            │");
            write("\u001b[8;3H│                            │");
            write("\u001b[9;3H└────────────────────────────┘");
            drawButton("cancel", "Cancel", 4, 7);
            drawButton("clear", "Clear", 15, 7);
        }
        if (client.wanted()) client.publish(describe());
    }

    static void drawButton(String key, String label, int col, int row) {
        var style = key.equals(focus) ? "\u001b[7m" : "";
        var place = "\u001b[" + (row + 1) + ";" + (col + 1) + "H";
        write(place + style + "[ " + label + " ]\u001b[0m");
    }

    static void press(String key) {
        if (key.equals("open")) {
            opened = true;
            focus = "cancel";
        } else {
            if (key.equals("clear")) commands = 0;
            opened = false;
            focus = "open"; // back to the button that opened the dialog
        }
    }

    static void act(ActionRequest action) {
        press(action.name() == ActionName.DISMISS ? "cancel" : action.key());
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
