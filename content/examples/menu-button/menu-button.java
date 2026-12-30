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

class MenuButton {
    static final List<String> ITEMS = List.of("File", "Folder", "Link");

    static int item = -1; // the current one in the menu, or -1 when it's closed
    static String status = "";

    static final Client client = new Client("files", MenuButton::write).onAction(MenuButton::onAction);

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
        var button =
                new Element(Role.BUTTON, "new")
                        .label("New")
                        .expanded(item >= 0)
                        .actions(ActionName.CLICK)
                        .bounds(new Bounds(0, 0, 9, 1));
        var children = new ArrayList<Element>();
        children.add(button);
        if (item >= 0) {
            button.controls("menu");
            children.add(describeMenu());
        }
        children.add(new Element(Role.STATUS, "status").value(status));
        var root = new Element(Role.GROUP, "root").label("File manager").children(children);
        return new Tree(root).focus(item >= 0 ? ITEMS.get(item) : "new");
    }

    static Element describeMenu() {
        var items = new ArrayList<Element>();
        for (int i = 0; i < ITEMS.size(); i++) {
            items.add(
                    new Element(Role.MENU_ITEM, ITEMS.get(i))
                            .label(ITEMS.get(i))
                            .pos(i + 1)
                            .size(ITEMS.size())
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(1, i + 2, 10, 1)));
        }
        return new Element(Role.MENU, "menu")
                .label("New")
                .actions(ActionName.DISMISS)
                .bounds(new Bounds(0, 1, 12, ITEMS.size() + 2))
                .children(items);
    }

    static void draw() {
        write("\u001b[H\u001b[J" + highlight("[ New v ]", item < 0));
        drawAt(0, 7, status);
        if (item >= 0) {
            drawAt(0, 1, "┌──────────┐");
            for (int i = 0; i < ITEMS.size(); i++) {
                var text = String.format(" %-9s", ITEMS.get(i));
                drawAt(0, i + 2, "│" + highlight(text, i == item) + "│");
            }
            drawAt(0, ITEMS.size() + 2, "└──────────┘");
        }
        // Leaves the terminal's own cursor on the current item, although it's hidden.
        drawAt(2, item >= 0 ? item + 2 : 0, "");
        if (client.wanted()) client.publish(describe());
    }

    static String highlight(String text, boolean isCurrent) {
        return isCurrent ? "\u001b[7m" + text + "\u001b[0m" : text;
    }

    static void drawAt(int col, int row, String text) {
        write("\u001b[" + (row + 1) + ";" + (col + 1) + "H" + text);
    }

    static void openMenu(int index) {
        item = index;
        status = "";
    }

    static void choose() {
        status = ITEMS.get(item) + " created";
        item = -1; // closes the menu, which moves the focus back to the button
    }

    static void onKey(String key) {
        if (item < 0) {
            switch (key) {
                case "\r", " ", "\u001b[B" -> openMenu(0); // Enter, Space and Down
                case "\u001b[A" -> openMenu(ITEMS.size() - 1); // Up
            }
        } else {
            switch (key) {
                case "\u001b[A" -> item = (item + ITEMS.size() - 1) % ITEMS.size(); // Up
                case "\u001b[B" -> item = (item + 1) % ITEMS.size(); // Down
                case "\r", " " -> choose(); // Enter and Space
                case "\u001b" -> item = -1; // Escape
            }
        }
    }

    static void onAction(ActionRequest action) {
        if (action.name() == ActionName.DISMISS) {
            item = -1;
        } else if (!action.key().equals("new")) {
            item = ITEMS.indexOf(action.key());
            choose();
        } else if (item < 0) {
            openMenu(0);
        } else {
            item = -1;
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
