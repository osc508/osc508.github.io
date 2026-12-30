import io.github.osc508.ActionName;
import io.github.osc508.ActionRequest;
import io.github.osc508.Bounds;
import io.github.osc508.Client;
import io.github.osc508.Element;
import io.github.osc508.Role;
import io.github.osc508.Selection;
import io.github.osc508.Tree;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;

class Commit {
    static final int LEFT = 13; // where the field starts
    static final int WIDTH = 40; // of the field
    static final int HEIGHT = 4;

    static String focus = "description";
    static String value = "";
    static int caret = 0; // in the field
    static String status = "";

    static final Client client = new Client("commit", Commit::write).onAction(Commit::act);

    public static void main(String[] args) throws IOException, InterruptedException {
        stty("raw -echo");
        write("\u001b[?1049h"); // the alternate screen
        client.start();
        try {
            while (true) {
                draw();
                var data = read();
                if (client.feed(data)) continue; // a message from the terminal
                if (data.contains("\u0003")) break; // Ctrl+C
                if (data.startsWith("\u001b")) press(data);
                else for (var key : data.split("")) press(key);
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
        var field =
                new Element(Role.TEXTBOX, "description")
                        .label("Description")
                        .multiline(true)
                        .placeholder("Optional")
                        .value(value)
                        .actions(ActionName.FOCUS)
                        .bounds(new Bounds(LEFT, 0, WIDTH, HEIGHT));
        if (focus.equals("description")) field.selection(new Selection(caret, caret));
        var button =
                new Element(Role.BUTTON, "commit")
                        .label("Commit")
                        .actions(ActionName.CLICK)
                        .bounds(new Bounds(LEFT, 5, 10, 1));
        var result = new Element(Role.STATUS, "status").value(status);
        var root =
                new Element(Role.GROUP, "root")
                        .label("New commit")
                        .children(List.of(field, button, result));
        return new Tree(root).focus(focus);
    }

    static void draw() {
        write("\u001b[?25l\u001b[H\u001b[J");
        drawAt(0, 0, "Description:");
        var lines = lines(value);
        for (int i = 0; i < HEIGHT; i++) {
            var line = String.format("%-" + WIDTH + "s", i < lines.length ? lines[i] : "");
            drawAt(LEFT, i, "\u001b[4m" + line + "\u001b[0m");
        }
        if (value.isEmpty()) drawAt(LEFT, 0, "\u001b[2;4mOptional\u001b[0m");
        var style = focus.equals("commit") ? "\u001b[7m" : "";
        drawAt(LEFT, 5, style + "[ Commit ]\u001b[0m");
        drawAt(LEFT, 7, status);
        if (focus.equals("description")) {
            drawAt(LEFT + col(), line(), "\u001b[?25h"); // shows the cursor
        }
        if (client.wanted()) client.publish(describe());
    }

    static void drawAt(int col, int row, String text) {
        write("\u001b[" + (row + 1) + ";" + (col + 1) + "H" + text);
    }

    static String[] lines(String text) {
        return text.split("\n", -1);
    }

    // The line that the caret is on.
    static int line() {
        return lines(value.substring(0, caret)).length - 1;
    }

    // How far along that line the caret is.
    static int col() {
        return lines(value.substring(0, caret))[line()].length();
    }

    static void moveTo(String key) {
        focus = key;
        caret = value.length();
    }

    static void moveLine(int step) {
        var lines = lines(value);
        var line = line() + step;
        if (line < 0 || line >= lines.length) return;
        var start = 0;
        for (int i = 0; i < line; i++) start += lines[i].length() + 1;
        caret = start + Math.min(col(), lines[line].length());
    }

    static void edit(String text, int newCaret) {
        var lines = lines(text);
        if (lines.length > HEIGHT) return;
        for (var line : lines) if (line.length() >= WIDTH) return;
        value = text;
        caret = newCaret;
        status = "";
    }

    static void commit() {
        // A real program would run Git.
        status = "Committed " + (value.isEmpty() ? "without" : "with") + " a description";
        value = "";
        caret = 0;
    }

    static void press(String key) {
        if (key.equals("\t") || key.equals("\u001b[Z")) { // Tab and Shift+Tab
            moveTo(focus.equals("commit") ? "description" : "commit");
        } else if (focus.equals("commit")) {
            if (key.equals(" ") || key.equals("\r")) commit(); // Space and Enter
        } else if (key.equals("\u001b[D")) { // Left
            caret = Math.max(caret - 1, 0);
        } else if (key.equals("\u001b[C")) { // Right
            caret = Math.min(caret + 1, value.length());
        } else if (key.equals("\u001b[A")) { // Up
            moveLine(-1);
        } else if (key.equals("\u001b[B")) { // Down
            moveLine(1);
        } else if (key.equals("\r")) { // Enter
            edit(value.substring(0, caret) + "\n" + value.substring(caret), caret + 1);
        } else if (key.equals("\u007f") && caret > 0) { // Backspace
            edit(value.substring(0, caret - 1) + value.substring(caret), caret - 1);
        } else if (key.matches("[ -~]")) {
            edit(value.substring(0, caret) + key + value.substring(caret), caret + 1);
        }
    }

    static void act(ActionRequest action) {
        if (action.name() == ActionName.FOCUS) moveTo(action.key());
        else commit();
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
