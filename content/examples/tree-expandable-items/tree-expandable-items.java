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
import java.util.stream.IntStream;

class Files {
    static class Item {
        final String name;
        final int folder; // the number of the folder it's in, or -1
        Boolean isOpen; // null for a file

        Item(String name, int folder, Boolean isOpen) {
            this.name = name;
            this.folder = folder;
            this.isOpen = isOpen;
        }
    }

    static final List<Item> FILES =
            List.of(
                    new Item("src", -1, false),
                    new Item("components", 0, false),
                    new Item("button.tsx", 1, null),
                    new Item("menu.tsx", 1, null),
                    new Item("app.ts", 0, null),
                    new Item("login.ts", 0, null),
                    new Item("tests", -1, false),
                    new Item("login.test.ts", 6, null),
                    new Item("package.json", -1, null),
                    new Item("README.md", -1, null));

    static int current = 0;
    static String status = "";

    static final Client client = new Client("files", Files::write).onAction(Files::act);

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
                switch (data) {
                    case "\u001b[A" -> move(-1); // Up
                    case "\u001b[B" -> move(1); // Down
                    case "\u001b[C" -> right(); // Right
                    case "\u001b[D" -> left(); // Left
                    case "\u001b[H" -> move(-FILES.size()); // Home
                    case "\u001b[F" -> move(FILES.size()); // End
                    case "\r" -> enter(); // Enter
                }
            }
        } finally {
            client.close(Duration.ZERO);
            while (!client.drained()) client.feed(read());
            write("\u001b[?25h\u001b[?1049l");
            stty("sane");
        }
    }

    // The files and folders on the screen, which are the ones in open folders.
    static List<Integer> rows() {
        return IntStream.range(0, FILES.size()).filter(Files::isShown).boxed().toList();
    }

    static boolean isShown(int i) {
        int folder = FILES.get(i).folder;
        return folder == -1 || (FILES.get(folder).isOpen && isShown(folder));
    }

    static int level(int i) {
        int folder = FILES.get(i).folder;
        return folder == -1 ? 1 : level(folder) + 1;
    }

    // Describes what's in a folder. What's in an open folder goes inside its element.
    static List<Element> describeItems(int folder) {
        var inside = FILES.stream().filter(file -> file.folder == folder).toList();
        var items = new ArrayList<Element>();
        for (var file : inside) {
            int i = FILES.indexOf(file);
            var item =
                    new Element(Role.TREE_ITEM, file.name)
                            .label(file.name)
                            .selected(i == current)
                            .level(level(i))
                            .pos(items.size() + 1)
                            .size(inside.size())
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(0, rows().indexOf(i) + 1, 26, 1));
            if (file.isOpen != null) {
                var action = file.isOpen ? ActionName.COLLAPSE : ActionName.EXPAND;
                item.expanded(file.isOpen).actions(ActionName.CLICK, action);
                if (file.isOpen) item.children(describeItems(i));
            }
            items.add(item);
        }
        return items;
    }

    // Describes the screen to screen readers. Runs after every frame.
    static Tree describe() {
        var root =
                new Element(Role.GROUP, "root")
                        .label("File explorer")
                        .children(
                                new Element(Role.TREE, "files")
                                        .label("Files")
                                        .children(describeItems(-1)),
                                new Element(Role.STATUS, "status").value(status));
        return new Tree(root).focus(FILES.get(current).name);
    }

    static void draw() {
        write("\u001b[H\u001b[J┌─ Files ────────────────┐\r\n");
        for (int i : rows()) {
            var file = FILES.get(i);
            var marker = i == current ? ">" : " ";
            var icon = file.isOpen == null ? " " : file.isOpen ? "-" : "+";
            var text = "  ".repeat(level(i) - 1) + icon + " " + file.name;
            write("│ " + marker + " " + String.format("%-20s", text) + " │\r\n");
        }
        write("└────────────────────────┘\r\n");
        write(status);
        if (client.wanted()) client.publish(describe());
    }

    static void move(int step) {
        var rows = rows();
        int to = rows.indexOf(current) + step;
        current = rows.get(Math.max(0, Math.min(to, rows.size() - 1)));
    }

    static void right() {
        var file = FILES.get(current);
        if (file.isOpen == null) return;
        if (file.isOpen) move(1); // to the first file in the folder
        else file.isOpen = true;
    }

    static void left() {
        var file = FILES.get(current);
        if (file.isOpen != null && file.isOpen) file.isOpen = false;
        else if (file.folder != -1) current = file.folder;
    }

    static void enter() {
        var file = FILES.get(current);
        if (file.isOpen != null) file.isOpen = !file.isOpen;
        else status = "Opened " + file.name;
    }

    static void act(ActionRequest action) {
        current = FILES.stream().map(file -> file.name).toList().indexOf(action.key());
        if (action.name() == ActionName.CLICK) enter();
        else FILES.get(current).isOpen = action.name() == ActionName.EXPAND;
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
