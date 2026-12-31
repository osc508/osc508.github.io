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

class Notebook {
    static final List<String> NOTES =
            List.of(
                    "Book list",
                    "Bread recipe",
                    "Budget for May",
                    "Garden plan",
                    "Holiday packing list",
                    "Meeting with Sam",
                    "Packing for Oslo",
                    "Piano practice");
    static final int LEFT = 8; // where the field starts
    static final int WIDTH = 24; // of the field

    static String text = "";
    static int caret = 0; // in the field
    static boolean inList = false; // whether the focus is in the list instead of the field
    static int current = 0; // the note that the focus is on there
    static String opened = "";

    static final Client client = new Client("notebook", Notebook::write).onAction(Notebook::act);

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
        var shown = matches();
        var field =
                new Element(Role.SEARCHBOX, "search")
                        .label("Search")
                        .value(text)
                        .actions(ActionName.FOCUS)
                        .bounds(new Bounds(LEFT, 0, WIDTH, 1));
        if (!inList) field.selection(new Selection(caret, caret));
        var children = new ArrayList<Element>();
        children.add(field);
        children.add(new Element(Role.STATUS, "status").value(status()));
        if (!shown.isEmpty()) {
            field.controls("notes");
            var options = new ArrayList<Element>();
            for (int i = 0; i < shown.size(); i++) {
                options.add(
                        new Element(Role.OPTION, shown.get(i))
                                .label(shown.get(i))
                                .selected(inList && i == current)
                                .pos(i + 1)
                                .size(shown.size())
                                .actions(ActionName.CLICK)
                                .bounds(new Bounds(0, i + 3, LEFT + WIDTH, 1)));
            }
            children.add(new Element(Role.LISTBOX, "notes").label("Notes").children(options));
        }
        var root = new Element(Role.GROUP, "root").label("Notebook").children(children);
        return new Tree(root).focus(inList ? shown.get(current) : "search");
    }

    // The notes that have the text in their name.
    static List<String> matches() {
        return NOTES.stream()
                .filter(note -> note.toLowerCase().contains(text.toLowerCase()))
                .toList();
    }

    static String status() {
        if (!opened.isEmpty()) return "Opened " + opened;
        var count = matches().size();
        return count == 0 ? "No notes" : count == 1 ? "1 note" : count + " notes";
    }

    static void draw() {
        var field = String.format("%-" + WIDTH + "s", text);
        write("\u001b[H\u001b[JSearch: \u001b[4m" + field + "\u001b[0m\r\n" + status() + "\r\n");
        var shown = matches();
        for (int i = 0; i < shown.size(); i++) {
            var note = shown.get(i);
            write(inList && i == current ? "\r\n\u001b[7m> " + note + "\u001b[0m" : "\r\n  " + note);
        }
        // Leaves the cursor where the focus is.
        write(inList ? "\u001b[" + (current + 4) + ";1H" : "\u001b[1;" + (LEFT + caret + 1) + "H");
        if (client.wanted()) client.publish(describe());
    }

    static void edit(String newText, int newCaret) {
        if (newText.length() >= WIDTH) return;
        text = newText;
        caret = newCaret;
        current = 0;
        opened = "";
    }

    static void press(String key) {
        if (inList) pressInList(key);
        else pressInField(key);
    }

    static void pressInList(String key) {
        switch (key) {
            case "\u001b[A" -> current = Math.max(current - 1, 0); // Up
            case "\u001b[B" -> current = Math.min(current + 1, matches().size() - 1); // Down
            case "\r" -> opened = matches().get(current); // Enter
            case "\t", "\u001b[Z", "\u001b", "/" -> inList = false; // Tab, Shift+Tab, Escape
        }
    }

    static void pressInField(String key) {
        switch (key) {
            case "\t", "\u001b[Z", "\u001b[B" -> // Tab, Shift+Tab and Down
                    inList = !matches().isEmpty();
            case "\u001b" -> edit("", 0); // Escape
            case "\u001b[D" -> caret = Math.max(caret - 1, 0); // Left
            case "\u001b[C" -> caret = Math.min(caret + 1, text.length()); // Right
            case "\u007f" -> { // Backspace
                if (caret > 0) {
                    edit(text.substring(0, caret - 1) + text.substring(caret), caret - 1);
                }
            }
            default -> {
                if (key.matches("[ -~]")) {
                    edit(text.substring(0, caret) + key + text.substring(caret), caret + 1);
                }
            }
        }
    }

    static void act(ActionRequest action) {
        inList = action.name() == ActionName.CLICK;
        if (!inList) return;
        current = matches().indexOf(action.key());
        opened = action.key();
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
