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
import java.util.stream.Stream;

class Database {
    static final List<String> FIELDS = List.of("host", "port", "user", "database", "certificate");
    static final List<String> BUTTONS = List.of("test", "add", "cancel");
    static final Map<String, String> LABELS =
            Map.of(
                    "host", "Host",
                    "port", "Port",
                    "user", "User",
                    "database", "Database",
                    "certificate", "Certificate",
                    "test", "Test Connection",
                    "add", "Add",
                    "cancel", "Cancel");
    static final Map<String, Integer> BUTTON_COLS = Map.of("test", 18, "add", 38, "cancel", 46);
    static final List<String> TAB_ORDER = Stream.concat(FIELDS.stream(), BUTTONS.stream()).toList();
    static final List<String> HINT =
            List.of("For example, /etc/db.pem. Leave it empty", "to connect without encryption");
    static final int WIDTH = 30; // of a field

    static String connection = "No connections";
    static boolean opened = false;
    static String focus = "open";
    static final Map<String, String> values = new HashMap<>();
    static int caret = 0; // in the field that has the focus
    static String status = "";

    static final Client client = new Client("database", Database::write).onAction(Database::act);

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
        var root = new Element(Role.GROUP, "root").label("Database client");
        if (opened) {
            var children = new ArrayList<Element>();
            for (var key : FIELDS) children.add(field(key, 5 + FIELDS.indexOf(key)));
            children.add(
                    new Element(Role.TEXT, "hint")
                            .label(String.join(" ", HINT))
                            .bounds(new Bounds(13, 10, 43, 2)));
            children.add(new Element(Role.STATUS, "status").value(status));
            for (var key : BUTTONS) {
                children.add(button(key, LABELS.get(key), BUTTON_COLS.get(key), 13));
            }
            // Only the dialog, and not what's behind it.
            root.children(
                    new Element(Role.DIALOG, "dialog")
                            .label("Add Connection")
                            .actions(ActionName.DISMISS)
                            .bounds(new Bounds(2, 4, 56, 11))
                            .children(children));
        } else {
            root.children(
                    new Element(Role.TEXT, "connection")
                            .label(connection)
                            .bounds(new Bounds(0, 0, connection.length(), 1)),
                    button("open", "Add Connection", 0, 2));
        }
        return new Tree(root).focus(focus);
    }

    static Element field(String key, int row) {
        var field =
                new Element(Role.TEXTBOX, key)
                        .label(LABELS.get(key))
                        .value(values.get(key))
                        .actions(ActionName.FOCUS)
                        .bounds(new Bounds(26, row, WIDTH, 1));
        if (key.equals("certificate")) field.describedBy("hint");
        if (key.equals(focus)) field.selection(new Selection(caret, caret));
        return field;
    }

    static Element button(String key, String label, int col, int row) {
        return new Element(Role.BUTTON, key)
                .label(label)
                .actions(ActionName.CLICK)
                .bounds(new Bounds(col, row, label.length() + 4, 1));
    }

    static void draw() {
        write("\u001b[?25l\u001b[H\u001b[J" + connection);
        drawButton("open", "Add Connection", 0, 2);
        if (opened) {
            drawAt(2, 4, "┌─ Add Connection " + "─".repeat(37) + "┐");
            for (int row = 5; row < 14; row++) drawAt(2, row, "│" + " ".repeat(54) + "│");
            drawAt(2, 14, "└" + "─".repeat(54) + "┘");
            for (var key : FIELDS) {
                var row = 5 + FIELDS.indexOf(key);
                var value = String.format("%-" + WIDTH + "s", values.get(key));
                drawAt(4, row, String.format("%21s", LABELS.get(key) + ":"));
                drawAt(26, row, "\u001b[4m" + value + "\u001b[0m");
            }
            drawAt(13, 10, HINT.get(0));
            drawAt(13, 11, HINT.get(1));
            drawAt(26, 12, status);
            for (var key : BUTTONS) drawButton(key, LABELS.get(key), BUTTON_COLS.get(key), 13);
            if (FIELDS.contains(focus)) {
                // Shows the cursor.
                drawAt(26 + caret, 5 + FIELDS.indexOf(focus), "\u001b[?25h");
            }
        }
        if (client.wanted()) client.publish(describe());
    }

    static void drawButton(String key, String label, int col, int row) {
        var style = key.equals(focus) ? "\u001b[7m" : "";
        drawAt(col, row, style + "[ " + label + " ]\u001b[0m");
    }

    static void drawAt(int col, int row, String text) {
        write("\u001b[" + (row + 1) + ";" + (col + 1) + "H" + text);
    }

    static void moveTo(String key) {
        focus = key;
        caret = values.getOrDefault(key, "").length();
    }

    static void click(String key) {
        switch (key) {
            case "test" -> {
                // A real program would connect to the server.
                var needed = Stream.of("host", "port", "user", "database");
                var complete = needed.noneMatch(field -> values.get(field).isEmpty());
                status = complete ? "Connection works" : "Connection incomplete";
            }
            case "open" -> {
                opened = true;
                for (var field : FIELDS) values.put(field, "");
                status = "";
                moveTo("host");
            }
            case "add", "cancel" -> {
                if (key.equals("add")) {
                    connection = "Connection: " + values.get("host") + ":" + values.get("port");
                }
                opened = false;
                moveTo("open"); // back to the button that opened the dialog
            }
        }
    }

    static void edit(String text, int newCaret) {
        values.put(focus, text);
        caret = newCaret;
        status = "";
    }

    static void press(String key) {
        if (opened && key.equals("\u001b")) { // Escape
            click("cancel");
        } else if (opened && (key.equals("\t") || key.equals("\u001b[Z"))) { // Tab and Shift+Tab
            var i = TAB_ORDER.indexOf(focus) + (key.equals("\t") ? 1 : -1);
            moveTo(TAB_ORDER.get(Math.floorMod(i, TAB_ORDER.size())));
        } else if (!FIELDS.contains(focus)) {
            if (key.equals(" ") || key.equals("\r")) click(focus); // Space and Enter
        } else {
            var text = values.get(focus);
            if (key.equals("\u001b[D")) { // Left
                caret = Math.max(caret - 1, 0);
            } else if (key.equals("\u001b[C")) { // Right
                caret = Math.min(caret + 1, text.length());
            } else if (key.equals("\u007f") && caret > 0) { // Backspace
                edit(text.substring(0, caret - 1) + text.substring(caret), caret - 1);
            } else if (key.matches("[ -~]") && text.length() < WIDTH - 1) {
                edit(text.substring(0, caret) + key + text.substring(caret), caret + 1);
            }
        }
    }

    static void act(ActionRequest action) {
        switch (action.name()) {
            case DISMISS -> click("cancel");
            case FOCUS -> moveTo(action.key());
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
