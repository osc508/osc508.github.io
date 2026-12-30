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
import java.util.List;

class Connect {
    static final int LEFT = 22; // where the fields start
    static final int WIDTH = 30; // of a field

    static class Field {
        final String key;
        final int row;
        final String error;
        String value = "";
        boolean invalid = false;

        Field(String key, int row, String error) {
            this.key = key;
            this.row = row;
            this.error = error;
        }
    }

    static final Field server = new Field("server", 0, "Enter a server");
    static final Field password = new Field("password", 2, "Enter a password");
    static final Field proxy = new Field("proxy", 4, "Enter a proxy server");
    static final List<Field> fields = List.of(server, password, proxy);

    static String focus = "server";
    static int caret = 0; // in the field with the focus
    static boolean useProxy = false;
    static String status = "";

    static final Client client = new Client("connect", Connect::write).onAction(Connect::act);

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
        var checkbox =
                new Element(Role.CHECKBOX, "use-proxy")
                        .label("Proxy server")
                        .checked(useProxy)
                        .actions(ActionName.CLICK)
                        .bounds(new Bounds(0, proxy.row, 16, 1));
        var button =
                new Element(Role.BUTTON, "connect")
                        .label("Connect")
                        .actions(ActionName.CLICK)
                        .bounds(new Bounds(LEFT, 6, 11, 1));
        var children =
                List.of(
                        textField(server).label("Server").required(true),
                        textField(password).label("Password").required(true).secret(true),
                        checkbox,
                        textField(proxy).labelledBy("use-proxy").disabled(!useProxy),
                        button,
                        new Element(Role.STATUS, "status").value(status));
        var root = new Element(Role.GROUP, "root").label("New connection").children(children);
        return new Tree(root).focus(focus);
    }

    static Element textField(Field field) {
        var element =
                new Element(Role.TEXTBOX, field.key)
                        .invalid(field.invalid)
                        .bounds(new Bounds(LEFT, field.row, WIDTH, 1));
        if (field.invalid) element.description(field.error);
        if (enabled(field.key)) element.actions(ActionName.FOCUS);
        if (field == password) return element; // a password never leaves the program
        if (field.key.equals(focus)) element.selection(new Selection(caret, caret));
        return element.value(field.value);
    }

    static void draw() {
        write("\u001b[?25l\u001b[H\u001b[J");
        drawAt(0, server.row, "Server (required):");
        drawAt(0, password.row, "Password (required):");
        var box = useProxy ? "[x] Proxy server" : "[ ] Proxy server";
        drawAt(0, proxy.row, (focus.equals("use-proxy") ? "\u001b[7m" : "") + box + "\u001b[0m");
        for (var field : fields) {
            var text = field == password ? "*".repeat(field.value.length()) : field.value;
            var style = enabled(field.key) ? "\u001b[4m" : "\u001b[2;4m";
            drawAt(LEFT, field.row, style + String.format("%-" + WIDTH + "s", text) + "\u001b[0m");
            if (field.invalid) drawAt(LEFT, field.row + 1, field.error);
        }
        drawAt(LEFT, 6, (focus.equals("connect") ? "\u001b[7m" : "") + "[ Connect ]\u001b[0m");
        drawAt(LEFT, 8, status);
        var field = focused();
        if (field != null) drawAt(LEFT + caret, field.row, "\u001b[?25h"); // shows the cursor
        if (client.wanted()) client.publish(describe());
    }

    static void drawAt(int col, int row, String text) {
        write("\u001b[" + (row + 1) + ";" + (col + 1) + "H" + text);
    }

    static boolean enabled(String key) {
        return !key.equals("proxy") || useProxy;
    }

    // The field with the focus, or null if it's on the check box or the button.
    static Field focused() {
        for (var field : fields) if (field.key.equals(focus)) return field;
        return null;
    }

    static void moveTo(String key) {
        focus = key;
        var field = focused();
        caret = field == null ? 0 : field.value.length();
    }

    // Moves to the next or the previous control, and skips a disabled one.
    static void move(int step) {
        var keys = new ArrayList<>(List.of("server", "password", "use-proxy", "proxy", "connect"));
        keys.removeIf(key -> !enabled(key));
        moveTo(keys.get((keys.indexOf(focus) + step + keys.size()) % keys.size()));
    }

    static void edit(Field field, String text, int newCaret) {
        if (text.length() >= WIDTH) return;
        field.value = text;
        field.invalid = false;
        caret = newCaret;
        status = "";
    }

    // Presses the check box or the button.
    static void click(String key) {
        if (key.equals("connect")) {
            connect();
            return;
        }
        useProxy = !useProxy;
        proxy.invalid = false;
        status = "";
    }

    static void connect() {
        for (var field : fields) field.invalid = enabled(field.key) && field.value.isEmpty();
        var invalid = fields.stream().filter(field -> field.invalid).toList();
        if (!invalid.isEmpty()) {
            status = "Not connected: " + invalid.size() + " to fix";
            moveTo(invalid.get(0).key);
            return;
        }
        // A real program would connect to the server.
        status = "Connected to " + server.value;
    }

    static void press(String key) {
        var field = focused();
        if (key.equals("\t")) {
            move(1);
        } else if (key.equals("\u001b[Z")) { // Shift+Tab
            move(-1);
        } else if (field == null) {
            if (key.equals(" ") || key.equals("\r")) click(focus); // Space and Enter
        } else if (key.equals("\r")) { // Enter
            connect();
        } else {
            typeIn(field, key);
        }
    }

    // Handles a key in a field.
    static void typeIn(Field field, String key) {
        var value = field.value;
        if (key.equals("\u001b[D")) { // Left
            caret = Math.max(caret - 1, 0);
        } else if (key.equals("\u001b[C")) { // Right
            caret = Math.min(caret + 1, value.length());
        } else if (key.equals("\u007f") && caret > 0) { // Backspace
            edit(field, value.substring(0, caret - 1) + value.substring(caret), caret - 1);
        } else if (key.matches("[ -~]")) {
            edit(field, value.substring(0, caret) + key + value.substring(caret), caret + 1);
        }
    }

    static void act(ActionRequest action) {
        moveTo(action.key());
        if (action.name() == ActionName.CLICK) click(action.key());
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
