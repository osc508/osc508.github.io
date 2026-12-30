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
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

class Commit {
    record Field(String key, String label, int row, int rows) {}

    static final List<Field> FIELDS =
            List.of(
                    new Field("summary", "Summary", 0, 1),
                    new Field("description", "Description", 2, 4));
    static final List<String> TAB_ORDER = List.of("summary", "description", "commit");
    static final int LEFT = 13; // where the fields start
    static final int WIDTH = 40; // of a field

    static String focus = "summary";
    static final Map<String, String> values =
            new HashMap<>(Map.of("summary", "", "description", ""));
    static int caret = 0; // in the field that has the focus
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
        var button =
                new Element(Role.BUTTON, "commit")
                        .label("Commit")
                        .actions(ActionName.CLICK)
                        .bounds(new Bounds(LEFT, 7, 10, 1));
        var result = new Element(Role.STATUS, "status").value(status);
        var fields = FIELDS.stream().map(Commit::describe);
        var root =
                new Element(Role.GROUP, "root")
                        .label("New commit")
                        .children(Stream.concat(fields, Stream.of(button, result)).toList());
        return new Tree(root).focus(focus);
    }

    static Element describe(Field field) {
        var element =
                new Element(Role.TEXTBOX, field.key())
                        .label(field.label())
                        .value(values.get(field.key()))
                        .actions(ActionName.FOCUS)
                        .bounds(new Bounds(LEFT, field.row(), WIDTH, field.rows()));
        if (field.key().equals("description")) element.multiline(true).placeholder("Optional");
        if (field.key().equals(focus)) element.selection(new Selection(caret, caret));
        return element;
    }

    static void draw() {
        write("\u001b[?25l\u001b[H\u001b[J");
        for (var field : FIELDS) {
            drawAt(0, field.row(), field.label() + ":");
            var lines = lines(values.get(field.key()));
            for (int i = 0; i < field.rows(); i++) {
                var line = String.format("%-" + WIDTH + "s", i < lines.length ? lines[i] : "");
                drawAt(LEFT, field.row() + i, "\u001b[4m" + line + "\u001b[0m");
            }
        }
        if (values.get("description").isEmpty()) {
            drawAt(LEFT, FIELDS.get(1).row(), "\u001b[2;4mOptional\u001b[0m");
        }
        var style = focus.equals("commit") ? "\u001b[7m" : "";
        drawAt(LEFT, 7, style + "[ Commit ]\u001b[0m");
        drawAt(LEFT, 9, status);
        if (values.containsKey(focus)) {
            // Shows the cursor.
            drawAt(LEFT + col(), focused().row() + line(), "\u001b[?25h");
        }
        if (client.wanted()) client.publish(describe());
    }

    static void drawAt(int col, int row, String text) {
        write("\u001b[" + (row + 1) + ";" + (col + 1) + "H" + text);
    }

    static Field focused() {
        return FIELDS.get(TAB_ORDER.indexOf(focus));
    }

    static String[] lines(String text) {
        return text.split("\n", -1);
    }

    // The line that the caret is on.
    static int line() {
        return lines(values.get(focus).substring(0, caret)).length - 1;
    }

    // How far along that line the caret is.
    static int col() {
        return lines(values.get(focus).substring(0, caret))[line()].length();
    }

    static void moveTo(String key) {
        focus = key;
        caret = values.getOrDefault(key, "").length();
    }

    static void moveLine(int step) {
        var lines = lines(values.get(focus));
        var line = line() + step;
        if (line < 0 || line >= lines.length) return;
        var start = 0;
        for (int i = 0; i < line; i++) start += lines[i].length() + 1;
        caret = start + Math.min(col(), lines[line].length());
    }

    static void edit(String text, int newCaret) {
        var lines = lines(text);
        if (lines.length > focused().rows()) return;
        for (var line : lines) if (line.length() >= WIDTH) return;
        values.put(focus, text);
        caret = newCaret;
        status = "";
    }

    static void commit() {
        if (values.get("summary").isEmpty()) {
            status = "Enter a summary first";
            return;
        }
        // A real program would run Git.
        status = "Committed: " + values.get("summary");
        values.replaceAll((key, text) -> "");
        caret = 0;
    }

    static void press(String key) {
        if (key.equals("\t") || key.equals("\u001b[Z")) { // Tab and Shift+Tab
            var i = TAB_ORDER.indexOf(focus) + (key.equals("\t") ? 1 : -1);
            moveTo(TAB_ORDER.get(Math.floorMod(i, TAB_ORDER.size())));
        } else if (focus.equals("commit")) {
            if (key.equals(" ") || key.equals("\r")) commit(); // Space and Enter
        } else {
            var text = values.get(focus);
            if (key.equals("\u001b[D")) { // Left
                caret = Math.max(caret - 1, 0);
            } else if (key.equals("\u001b[C")) { // Right
                caret = Math.min(caret + 1, text.length());
            } else if (key.equals("\u001b[A")) { // Up
                moveLine(-1);
            } else if (key.equals("\u001b[B")) { // Down
                moveLine(1);
            } else if (key.equals("\r") && focus.equals("summary")) { // Enter
                commit();
            } else if (key.equals("\r")) {
                edit(text.substring(0, caret) + "\n" + text.substring(caret), caret + 1);
            } else if (key.equals("\u007f") && caret > 0) { // Backspace
                edit(text.substring(0, caret - 1) + text.substring(caret), caret - 1);
            } else if (key.matches("[ -~]")) {
                edit(text.substring(0, caret) + key + text.substring(caret), caret + 1);
            }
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
