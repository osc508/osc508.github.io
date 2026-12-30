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

class Menubar {
    record Menu(String label, List<String> items) {}

    static final List<Menu> MENUS =
            List.of(
                    new Menu("File", List.of("Open", "Rename", "Delete")),
                    new Menu("Edit", List.of("Cut", "Copy", "Paste")),
                    new Menu("View", List.of("Hidden Files", "Sort By Name", "Sort By Size")));

    static int menu = 0; // the current one
    static int item = -1; // the current one in the open menu, or -1 when it's closed
    static boolean hiddenFiles = false;
    static String sort = "Sort By Name";
    static String status = "";

    static final Client client = new Client("files", Menubar::write).onAction(Menubar::onAction);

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

    // Items that turn on and off have a role of their own, and so do items that
    // belong together, where only one is on at a time.
    static Role roleOf(String label) {
        if (label.equals("Hidden Files")) return Role.MENU_ITEM_CHECKBOX;
        return label.startsWith("Sort") ? Role.MENU_ITEM_RADIO : Role.MENU_ITEM;
    }

    static boolean isChecked(String label) {
        return label.equals("Hidden Files") ? hiddenFiles : label.equals(sort);
    }

    // Describes the screen to screen readers. Runs after every frame.
    static Tree describe() {
        var titles = new ArrayList<Element>();
        for (int i = 0; i < MENUS.size(); i++) {
            var label = MENUS.get(i).label();
            boolean isOpen = i == menu && item >= 0;
            var title =
                    new Element(Role.MENU_ITEM, label)
                            .label(label)
                            .expanded(isOpen)
                            .pos(i + 1)
                            .size(MENUS.size())
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(i * 6, 0, 6, 1));
            if (isOpen) title.controls(label + " menu");
            titles.add(title);
        }
        var children = new ArrayList<Element>();
        children.add(new Element(Role.MENU_BAR, "menubar").label("Main menu").children(titles));
        if (item >= 0) children.add(describeMenu());
        children.add(new Element(Role.STATUS, "status").value(status));
        var root = new Element(Role.GROUP, "root").label("File manager").children(children);
        var open = MENUS.get(menu);
        return new Tree(root).focus(item >= 0 ? open.items().get(item) : open.label());
    }

    static Element describeMenu() {
        var open = MENUS.get(menu);
        int size = open.items().size();
        var items = new ArrayList<Element>();
        for (int i = 0; i < size; i++) {
            var label = open.items().get(i);
            var element =
                    new Element(roleOf(label), label)
                            .label(label)
                            .pos(i + 1)
                            .size(size)
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(menu * 6 + 1, i + 2, 18, 1));
            if (roleOf(label) != Role.MENU_ITEM) element.checked(isChecked(label));
            items.add(element);
        }
        return new Element(Role.MENU, open.label() + " menu")
                .label(open.label())
                .actions(ActionName.DISMISS)
                .bounds(new Bounds(menu * 6, 1, 20, size + 2))
                .children(items);
    }

    static void draw() {
        write("\u001b[H\u001b[J");
        for (int i = 0; i < MENUS.size(); i++) {
            write(highlight(" " + MENUS.get(i).label() + " ", i == menu));
        }
        drawAt(0, 7, status);
        int col = menu * 6;
        if (item >= 0) {
            var items = MENUS.get(menu).items();
            drawAt(col, 1, "┌" + "─".repeat(18) + "┐");
            for (int i = 0; i < items.size(); i++) {
                var mark = isChecked(items.get(i)) ? "*" : " ";
                var text = String.format(" %s %-15s", mark, items.get(i));
                drawAt(col, i + 2, "│" + highlight(text, i == item) + "│");
            }
            drawAt(col, items.size() + 2, "└" + "─".repeat(18) + "┘");
        }
        // Leaves the terminal's own cursor on the current item, although it's hidden.
        drawAt(col + 1, item >= 0 ? item + 2 : 0, "");
        if (client.wanted()) client.publish(describe());
    }

    static String highlight(String text, boolean isCurrent) {
        return isCurrent ? "\u001b[7m" + text + "\u001b[0m" : text;
    }

    static void drawAt(int col, int row, String text) {
        write("\u001b[" + (row + 1) + ";" + (col + 1) + "H" + text);
    }

    // Up and down. In a closed menu, down opens it on the first item and up on the last.
    static void moveItem(int step) {
        int size = MENUS.get(menu).items().size();
        if (item >= 0) item = (item + step + size) % size;
        else item = step > 0 ? 0 : size - 1;
        status = "";
    }

    // Left and right. An open menu closes, and the one beside it opens.
    static void moveMenu(int step) {
        menu = (menu + step + MENUS.size()) % MENUS.size();
        if (item >= 0) item = 0;
    }

    static void choose() {
        var label = MENUS.get(menu).items().get(item);
        var role = roleOf(label);
        if (role == Role.MENU_ITEM_CHECKBOX) hiddenFiles = !hiddenFiles;
        if (role == Role.MENU_ITEM_RADIO) sort = label;
        if (role == Role.MENU_ITEM) status = label + " chosen";
        else status = label + (isChecked(label) ? " on" : " off");
        item = -1; // closes the menu
    }

    static void onKey(String key) {
        switch (key) {
            case "\u001b[A" -> moveItem(-1); // Up
            case "\u001b[B" -> moveItem(1); // Down
            case "\u001b[C" -> moveMenu(1); // Right
            case "\u001b[D" -> moveMenu(-1); // Left
            case "\u001b" -> item = -1; // Escape
            case "\r", " " -> { // Enter and Space
                if (item < 0) moveItem(1);
                else choose();
            }
        }
    }

    static void onAction(ActionRequest action) {
        int index = MENUS.stream().map(Menu::label).toList().indexOf(action.key());
        if (action.name() == ActionName.DISMISS) {
            item = -1;
        } else if (index >= 0) {
            boolean isOpen = item >= 0 && index == menu;
            menu = index;
            item = isOpen ? -1 : 0;
        } else {
            item = MENUS.get(menu).items().indexOf(action.key());
            choose();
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
