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

class ContextMenu {
    static final List<String> FILES = List.of("app.ts", "login.ts", "menu.ts");

    // An item in the menu, with a key that chooses it and what the status says then.
    record Item(String label, String key, String done) {}

    static final List<Item> ITEMS =
            List.of(
                    new Item("Open", "o", "Opened"),
                    new Item("Stage", "s", "Staged"),
                    new Item("Discard", "d", "Discarded"));

    static final String HINT = "Press m for a menu";

    static int file = 0; // the current one
    static int item = -1; // the current one in the menu, or -1 when it's closed
    static String status = "";

    static final Client client = new Client("changes", ContextMenu::write).onAction(ContextMenu::onAction);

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
        var options = new ArrayList<Element>();
        for (int i = 0; i < FILES.size(); i++) {
            options.add(
                    new Element(Role.OPTION, FILES.get(i))
                            .label(FILES.get(i))
                            .selected(i == file)
                            .pos(i + 1)
                            .size(FILES.size())
                            .actions(ActionName.FOCUS, ActionName.SHOW_CONTEXT_MENU)
                            .bounds(new Bounds(0, i + 1, 24, 1)));
        }
        var children = new ArrayList<Element>();
        children.add(
                new Element(Role.LISTBOX, "files")
                        .label("Files")
                        .description(HINT)
                        .children(options));
        if (item >= 0) children.add(describeMenu());
        children.add(new Element(Role.STATUS, "status").value(status));
        var root = new Element(Role.GROUP, "root").label("Changes").children(children);
        return new Tree(root).focus(item >= 0 ? ITEMS.get(item).label() : FILES.get(file));
    }

    static Element describeMenu() {
        var items = new ArrayList<Element>();
        for (int i = 0; i < ITEMS.size(); i++) {
            items.add(
                    new Element(Role.MENU_ITEM, ITEMS.get(i).label())
                            .label(ITEMS.get(i).label())
                            .description(ITEMS.get(i).key())
                            .pos(i + 1)
                            .size(ITEMS.size())
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(7, file + i + 3, 13, 1)));
        }
        return new Element(Role.MENU, "menu")
                .label("Actions")
                .actions(ActionName.DISMISS)
                .bounds(new Bounds(6, file + 2, 15, ITEMS.size() + 2))
                .children(items);
    }

    static void draw() {
        write("\u001b[H\u001b[J┌─ Files ──────────────┐\r\n");
        for (int i = 0; i < FILES.size(); i++) {
            write(String.format("│ %s %-18s │\r\n", i == file ? ">" : " ", FILES.get(i)));
        }
        write("└──────────────────────┘\r\n");
        write(HINT + "\r\n" + status);
        if (item >= 0) {
            drawAt(6, file + 2, "┌─────────────┐");
            for (int i = 0; i < ITEMS.size(); i++) {
                var text = String.format(" %-10s%s ", ITEMS.get(i).label(), ITEMS.get(i).key());
                var style = i == item ? "\u001b[7m" : "";
                drawAt(6, file + i + 3, "│" + style + text + "\u001b[0m│");
            }
            drawAt(6, file + ITEMS.size() + 3, "└─────────────┘");
        }
        // Leaves the terminal's own cursor on the current item, although it's hidden.
        if (item >= 0) drawAt(8, file + item + 3, "");
        else drawAt(4, file + 1, "");
        if (client.wanted()) client.publish(describe());
    }

    static void drawAt(int col, int row, String text) {
        write("\u001b[" + (row + 1) + ";" + (col + 1) + "H" + text);
    }

    static void move(int step) {
        if (item >= 0) item = (item + step + ITEMS.size()) % ITEMS.size();
        else file = Math.max(0, Math.min(file + step, FILES.size() - 1));
    }

    static void openMenu() {
        item = 0;
        status = "";
    }

    static void choose(int index) {
        status = ITEMS.get(index).done() + " " + FILES.get(file);
        item = -1; // closes the menu, which moves the focus back to the file
    }

    static void onKey(String key) {
        int index = ITEMS.stream().map(Item::key).toList().indexOf(key);
        if (key.equals("\u001b[A")) move(-1); // Up
        else if (key.equals("\u001b[B")) move(1); // Down
        else if (item < 0 && key.equals("m")) openMenu();
        else if (item < 0) return;
        else if (key.equals("\u001b")) item = -1; // Escape
        else if (key.equals("\r")) choose(item); // Enter
        else if (index >= 0) choose(index);
    }

    static void onAction(ActionRequest action) {
        switch (action.name()) {
            case DISMISS -> item = -1;
            case CLICK -> choose(ITEMS.stream().map(Item::label).toList().indexOf(action.key()));
            case SHOW_CONTEXT_MENU -> {
                file = FILES.indexOf(action.key());
                openMenu();
            }
            case FOCUS -> {
                file = FILES.indexOf(action.key());
                item = -1;
            }
            default -> {}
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
