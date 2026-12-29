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
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

class Editor {
    static final String FILE =
            """
            theme = dark
            editor = vim
            diff = vim
            pager = less\
            """;
    static final int FILE_WIDTH = 56;
    static final int FILE_ROWS = 5;
    static final List<String> FIELDS = List.of("find", "replacement");
    static final int FIELD_WIDTH = 30;
    static final List<String> BUTTONS = List.of("next", "replace", "close");
    static final Map<String, Integer> BUTTON_COLS = Map.of("next", 13, "replace", 27, "close", 39);
    static final Map<String, String> LABELS =
            Map.of(
                    "find", "Find",
                    "replacement", "Replace with",
                    "next", "Find Next",
                    "replace", "Replace",
                    "close", "Close");
    static final List<String> TAB_ORDER = // while the dialog is open
            List.of("find", "replacement", "next", "replace", "close", "file");

    static boolean opened = false;
    static String focus = "file";
    static final Map<String, String> values =
            new HashMap<>(Map.of("file", FILE, "find", "", "replacement", ""));
    static final Map<String, Selection> selections = new HashMap<>();
    static String status = "";

    static final Client client = new Client("editor", Editor::write).onAction(Editor::act);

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
        var children = new ArrayList<Element>();
        // The file is always here, also while the dialog is open.
        children.add(
                new Element(Role.TEXTBOX, "file")
                        .label("config.ini")
                        .multiline(true)
                        .value(values.get("file"))
                        .selection(selection("file"))
                        .actions(ActionName.FOCUS)
                        .bounds(new Bounds(0, 0, FILE_WIDTH, FILE_ROWS)));
        if (opened) {
            var inside = new ArrayList<Element>();
            for (var key : FIELDS) inside.add(field(key, 7 + FIELDS.indexOf(key)));
            inside.add(new Element(Role.STATUS, "status").value(status));
            for (var key : BUTTONS) inside.add(button(key));
            children.add(
                    new Element(Role.DIALOG, "dialog")
                            .label("Find and Replace")
                            .actions(ActionName.DISMISS)
                            .bounds(new Bounds(0, 6, 56, 6))
                            .children(inside));
        }
        var root = new Element(Role.GROUP, "root").label("Editor").children(children);
        return new Tree(root).focus(focus);
    }

    static Element field(String key, int row) {
        return new Element(Role.TEXTBOX, key)
                .label(LABELS.get(key))
                .value(values.get(key))
                .selection(key.equals(focus) ? selection(key) : null)
                .actions(ActionName.FOCUS)
                .bounds(new Bounds(16, row, FIELD_WIDTH, 1));
    }

    static Element button(String key) {
        var label = LABELS.get(key);
        return new Element(Role.BUTTON, key)
                .label(label)
                .actions(ActionName.CLICK)
                .bounds(new Bounds(BUTTON_COLS.get(key), 10, label.length() + 4, 1));
    }

    static void draw() {
        var file = values.get("file");
        int start = start("file"), end = end("file");
        var selected = "\u001b[7m" + file.substring(start, end) + "\u001b[0m";
        file = file.substring(0, start) + selected + file.substring(end);
        write("\u001b[?25l\u001b[H\u001b[J" + file.replace("\n", "\r\n"));
        if (opened) {
            drawAt(0, 6, "┌─ Find and Replace " + "─".repeat(35) + "┐");
            for (int row = 7; row < 11; row++) drawAt(0, row, "│" + " ".repeat(54) + "│");
            drawAt(0, 11, "└" + "─".repeat(54) + "┘");
            for (var key : FIELDS) {
                var row = 7 + FIELDS.indexOf(key);
                var value = String.format("%-" + FIELD_WIDTH + "s", values.get(key));
                drawAt(2, row, String.format("%13s", LABELS.get(key) + ":"));
                drawAt(16, row, "\u001b[4m" + value + "\u001b[0m");
            }
            drawAt(2, 9, status);
            for (var key : BUTTONS) {
                var style = key.equals(focus) ? "\u001b[7m" : "";
                drawAt(BUTTON_COLS.get(key), 10, style + "[ " + LABELS.get(key) + " ]\u001b[0m");
            }
        } else {
            drawAt(0, 6, "Ctrl+F: Find and Replace");
        }
        // Shows the cursor.
        if (focus.equals("file")) {
            drawAt(col(caret()), row(caret()), "\u001b[?25h");
        } else if (FIELDS.contains(focus)) {
            drawAt(16 + caret(), 7 + FIELDS.indexOf(focus), "\u001b[?25h");
        }
        if (client.wanted()) client.publish(describe());
    }

    static void drawAt(int col, int row, String text) {
        write("\u001b[" + (row + 1) + ";" + (col + 1) + "H" + text);
    }

    static Selection selection(String key) {
        return selections.getOrDefault(key, new Selection(0, 0));
    }

    // The two ends of what's selected, in the order that they're in the text.
    static int start(String key) {
        return Math.min(selection(key).anchor(), selection(key).focus());
    }

    static int end(String key) {
        return Math.max(selection(key).anchor(), selection(key).focus());
    }

    static int caret() {
        return selection(focus).focus();
    }

    static void moveCaret(int to) {
        selections.put(focus, new Selection(to, to));
    }

    // The row and the column of a place in the file.
    static int row(int offset) {
        return values.get("file").substring(0, offset).split("\n", -1).length - 1;
    }

    static int col(int offset) {
        return offset - values.get("file").lastIndexOf('\n', offset - 1) - 1;
    }

    static void click(String key) {
        switch (key) {
            case "next" -> status = findNext();
            case "replace" -> {
                var found = values.get("file").substring(start("file"), end("file"));
                if (!found.isEmpty() && found.equals(values.get("find"))) {
                    replaceSelection("file", values.get("replacement"));
                    status = "Replaced. " + findNext();
                } else {
                    status = findNext();
                }
            }
            case "close" -> {
                opened = false;
                focus = "file";
            }
        }
    }

    // Selects the next match in the file, and returns what to say about it.
    static String findNext() {
        var file = values.get("file");
        var text = values.get("find");
        var start = file.indexOf(text, end("file"));
        if (start < 0) start = file.indexOf(text); // from the top again
        if (text.isEmpty() || start < 0) return "No matches";
        selections.put("file", new Selection(start, start + text.length()));
        return "Line " + (row(start) + 1) + ": " + file.split("\n")[row(start)];
    }

    static void replaceSelection(String key, String text) {
        int start = start(key), end = end(key);
        var value = values.get(key);
        values.put(key, value.substring(0, start) + text + value.substring(end));
        selections.put(key, new Selection(start + text.length(), start + text.length()));
    }

    static void press(String key) {
        if (key.equals("\u0006")) { // Ctrl+F
            opened = true;
            status = "";
            focus = "find";
        } else if (opened && (key.equals("\t") || key.equals("\u001b[Z"))) { // Tab and Shift+Tab
            var i = TAB_ORDER.indexOf(focus) + (key.equals("\t") ? 1 : -1);
            focus = TAB_ORDER.get(Math.floorMod(i, TAB_ORDER.size()));
        } else if (focus.equals("file")) {
            edit(key);
        } else if (key.equals("\u001b")) { // Escape
            click("close");
        } else if (FIELDS.contains(focus)) {
            if (key.equals("\r")) click("next"); // Enter
            else edit(key);
        } else if (key.equals(" ") || key.equals("\r")) { // Space and Enter
            click(focus);
        }
    }

    // Handles a key in the file or in a field.
    static void edit(String key) {
        var text = values.get(focus);
        var lines = text.split("\n", -1);
        if (key.equals("\u001b[D")) { // Left
            moveCaret(Math.max(caret() - 1, 0));
        } else if (key.equals("\u001b[C")) { // Right
            moveCaret(Math.min(caret() + 1, text.length()));
        } else if (key.equals("\u001b[A") || key.equals("\u001b[B")) { // Up and Down
            if (!focus.equals("file")) return;
            var row = row(caret()) + (key.equals("\u001b[B") ? 1 : -1);
            if (row < 0 || row == lines.length) return;
            var to = Math.min(col(caret()), lines[row].length());
            for (int i = 0; i < row; i++) to += lines[i].length() + 1;
            moveCaret(to);
        } else if (key.equals("\u007f")) { // Backspace
            if (start(focus) == end(focus)) {
                selections.put(focus, new Selection(Math.max(caret() - 1, 0), caret()));
            }
            replaceSelection(focus, "");
        } else if (key.equals("\r")) { // Enter
            if (lines.length < FILE_ROWS) replaceSelection(focus, "\n");
        } else if (key.matches("[ -~]")) {
            var isFile = focus.equals("file");
            var line = lines[isFile ? row(caret()) : 0];
            if (line.length() < (isFile ? FILE_WIDTH : FIELD_WIDTH) - 1) {
                replaceSelection(focus, key);
            }
        }
    }

    static void act(ActionRequest action) {
        switch (action.name()) {
            case DISMISS -> click("close");
            case FOCUS -> focus = action.key();
            default -> click(action.key());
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
