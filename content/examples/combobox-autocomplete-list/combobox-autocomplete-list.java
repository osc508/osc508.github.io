import io.github.osc508.ActionName;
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

class FileFinder {
    static final List<String> FILES =
            List.of(
                    "app.ts",
                    "config.ts",
                    "login.css",
                    "login.test.ts",
                    "login.ts",
                    "package.json",
                    "README.md",
                    "tsconfig.json");

    static String text = "";
    static int caret = 0;
    static boolean isOpen = false;
    static int current = 0; // the option that Enter chooses
    static boolean inList = false; // whether the user has moved to it with the arrow keys

    static final Client client =
            new Client("file", FileFinder::write).onAction(action -> choose(action.key()));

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
            write("\u001b[?1049l");
            stty("sane");
        }
    }

    // Describes the screen to screen readers. Runs after every frame.
    static Tree describe() {
        var shown = options();
        var active = shown.isEmpty() ? null : shown.get(current);

        var combobox =
                new Element(Role.COMBOBOX, "file")
                        .label("File")
                        .value(text)
                        .selection(new Selection(caret, caret))
                        .expanded(!shown.isEmpty())
                        .activeDescendant(active)
                        .bounds(new Bounds(6, 0, 20, 1));
        var children = new ArrayList<Element>();
        children.add(combobox);
        children.add(new Element(Role.STATUS, "status").value(status()));
        if (!shown.isEmpty()) {
            combobox.controls("options");
            var options = new ArrayList<Element>();
            for (int i = 0; i < shown.size(); i++) {
                options.add(
                        new Element(Role.OPTION, shown.get(i))
                                .label(shown.get(i))
                                .selected(i == current)
                                .pos(i + 1)
                                .size(shown.size())
                                .actions(ActionName.CLICK)
                                .bounds(new Bounds(0, i + 2, 27, 1)));
            }
            children.add(new Element(Role.LISTBOX, "options").label("File").children(options));
        }

        var root = new Element(Role.GROUP, "root").label("File finder").children(children);
        return new Tree(root).focus(inList ? active : "file");
    }

    static List<String> options() {
        if (!isOpen) return List.of();
        var start = text.toLowerCase();
        return FILES.stream().filter(file -> file.toLowerCase().startsWith(start)).toList();
    }

    static String status() {
        if (!isOpen) return "";
        var count = options().size();
        return count == 0 ? "No matches" : count == 1 ? "1 match" : count + " matches";
    }

    static void draw() {
        write("\u001b[H\u001b[JFile: " + text + "\r\n" + status());
        var shown = options();
        for (int i = 0; i < shown.size(); i++) {
            var file = shown.get(i);
            write("\r\n" + (i == current ? "\u001b[7m> " + file + "\u001b[0m" : "  " + file));
        }
        write("\u001b[1;" + (7 + caret) + "H");
        if (client.wanted()) client.publish(describe());
    }

    static void choose(String file) {
        text = file;
        caret = file.length();
        isOpen = false;
        inList = false;
    }

    static void move(int step) {
        if (options().isEmpty()) {
            isOpen = true;
            current = step == 1 ? -1 : 0;
        }
        if (!options().isEmpty()) {
            current = Math.floorMod(current + step, options().size());
            inList = true;
        }
    }

    static void edit(String newText, int newCaret) {
        text = newText;
        caret = newCaret;
        isOpen = !newText.isEmpty();
        current = 0;
    }

    static void press(String key) {
        if (key.equals("\u001b[B")) { // Down
            move(1);
            return;
        }
        if (key.equals("\u001b[A")) { // Up
            move(-1);
            return;
        }

        inList = false; // every other key goes back to the field
        if (key.equals("\r") && !options().isEmpty()) { // Enter
            choose(options().get(current));
        } else if (key.equals("\u001b")) { // Escape
            if (options().isEmpty()) edit("", 0);
            else isOpen = false;
        } else if (key.equals("\u001b[D")) { // Left
            caret = Math.max(caret - 1, 0);
        } else if (key.equals("\u001b[C")) { // Right
            caret = Math.min(caret + 1, text.length());
        } else if (key.equals("\u007f") && caret > 0) { // Backspace
            edit(text.substring(0, caret - 1) + text.substring(caret), caret - 1);
        } else if (key.matches("[ -~]")) {
            edit(text.substring(0, caret) + key + text.substring(caret), caret + 1);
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
