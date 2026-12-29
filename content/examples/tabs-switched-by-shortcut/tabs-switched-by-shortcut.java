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

class Branches {
    static final List<String> TABS = List.of("Local branches", "Remotes", "Tags");
    static final int[] COLS = {0, 17, 27}; // where each tab starts on the screen
    static final List<List<String>> ITEMS =
            List.of(
                    List.of("main", "login-redirect", "dark-mode"),
                    List.of("origin", "upstream"),
                    List.of("v1.0.0", "v1.1.0", "v2.0.0"));

    static int tab = 0;
    static final int[] current = {0, 0, 0}; // the item that the user is on in each tab

    static final Client client = new Client("branches", Branches::write).onAction(Branches::act);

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
                var last = ITEMS.get(tab).size() - 1;
                switch (data) {
                    case "[" -> tab = (tab + TABS.size() - 1) % TABS.size();
                    case "]" -> tab = (tab + 1) % TABS.size();
                    case "\u001b[A" -> current[tab] = Math.max(current[tab] - 1, 0); // Up
                    case "\u001b[B" -> current[tab] = Math.min(current[tab] + 1, last); // Down
                }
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
        var tabs = new ArrayList<Element>();
        for (int i = 0; i < TABS.size(); i++) {
            tabs.add(
                    new Element(Role.TAB, "tab " + i)
                            .label(TABS.get(i))
                            .selected(i == tab)
                            .pos(i + 1)
                            .size(TABS.size())
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(COLS[i], 0, TABS.get(i).length() + 2, 1)));
        }
        var items = ITEMS.get(tab);
        var options = new ArrayList<Element>();
        for (int i = 0; i < items.size(); i++) {
            options.add(
                    new Element(Role.OPTION, items.get(i))
                            .label(items.get(i))
                            .selected(i == current[tab])
                            .pos(i + 1)
                            .size(items.size())
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(0, i + 2, items.get(i).length() + 2, 1)));
        }
        var name = TABS.get(tab);
        var root =
                new Element(Role.GROUP, "root")
                        .label("Repository")
                        .children(
                                new Element(Role.TAB_LIST, "tabs").label("Branches").children(tabs),
                                // The list has the tab's name, because the focus never goes to the
                                // tab.
                                new Element(Role.LISTBOX, name).label(name).children(options));
        return new Tree(root).focus(items.get(current[tab]));
    }

    static void draw() {
        write("\u001b[H\u001b[J");
        for (int i = 0; i < TABS.size(); i++) {
            var style = i == tab ? "\u001b[7m" : "";
            write("\u001b[1;" + (COLS[i] + 1) + "H" + style + " " + TABS.get(i) + " \u001b[0m");
        }
        write("\r\n");
        for (int i = 0; i < ITEMS.get(tab).size(); i++) {
            write("\r\n" + (i == current[tab] ? ">" : " ") + " " + ITEMS.get(tab).get(i));
        }
        if (client.wanted()) client.publish(describe());
    }

    static void act(ActionRequest action) {
        if (action.key().startsWith("tab ")) {
            tab = Integer.parseInt(action.key().substring(4));
        } else if (ITEMS.get(tab).contains(action.key())) {
            current[tab] = ITEMS.get(tab).indexOf(action.key());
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
