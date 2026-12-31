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
import java.util.HashSet;
import java.util.List;
import java.util.Set;

class Settings {
    static final List<String> TABS = List.of("General", "Display", "Sound");
    static final int[] COLS = {0, 10, 20}; // where each tab starts on the screen
    static final List<List<String>> OPTIONS =
            List.of(
                    List.of("Save when I leave", "Check spelling"),
                    List.of("Line numbers", "Wrap long lines"),
                    List.of("Ring the bell", "Typing sounds"));

    static int tab = 0;
    static String focus = "General"; // a tab or an option
    static final Set<String> checked = new HashSet<>(Set.of("Save when I leave", "Line numbers"));

    static final Client client = new Client("settings", Settings::write).onAction(Settings::act);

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
                press(data);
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
                    new Element(Role.TAB, TABS.get(i))
                            .label(TABS.get(i))
                            .selected(i == tab)
                            .pos(i + 1)
                            .size(TABS.size())
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(COLS[i], 0, TABS.get(i).length() + 2, 1)));
        }
        var options = new ArrayList<Element>();
        for (var option : OPTIONS.get(tab)) {
            options.add(
                    new Element(Role.CHECKBOX, option)
                            .label(option)
                            .checked(checked.contains(option))
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(0, options.size() + 2, option.length() + 4, 1)));
        }
        var root =
                new Element(Role.GROUP, "root")
                        .label("Notebook")
                        .children(
                                new Element(Role.TAB_LIST, "tabs").label("Settings").children(tabs),
                                // Only the panel that's on the screen is in the tree.
                                new Element(Role.TAB_PANEL, "panel " + tab)
                                        .label(TABS.get(tab))
                                        .children(options));
        return new Tree(root).focus(focus);
    }

    static void draw() {
        write("\u001b[H\u001b[J");
        for (int i = 0; i < TABS.size(); i++) {
            var name = TABS.get(i);
            var text = i == tab ? "[" + name + "]" : " " + name + " ";
            write("\u001b[1;" + (COLS[i] + 1) + "H" + style(name) + text + "\u001b[0m");
        }
        write("\r\n");
        for (var option : OPTIONS.get(tab)) {
            var mark = checked.contains(option) ? "x" : " ";
            write("\r\n" + style(option) + "[" + mark + "] " + option + "\u001b[0m");
        }
        if (client.wanted()) client.publish(describe());
    }

    static String style(String key) {
        return key.equals(focus) ? "\u001b[7m" : "";
    }

    static void press(String key) {
        var onTabs = TABS.contains(focus);
        switch (key) {
            case "\t" -> move(1);
            case "\u001b[Z" -> move(-1); // Shift+Tab
            case "\u001b[D" -> { // Left
                if (onTabs) show(tab - 1);
            }
            case "\u001b[C" -> { // Right
                if (onTabs) show(tab + 1);
            }
            case " " -> {
                if (!onTabs) toggle();
            }
        }
    }

    static void move(int step) {
        var stops = new ArrayList<>(OPTIONS.get(tab));
        stops.add(0, TABS.get(tab));
        focus = stops.get((stops.indexOf(focus) + step + stops.size()) % stops.size());
    }

    static void show(int i) {
        tab = (i + TABS.size()) % TABS.size();
        focus = TABS.get(tab);
    }

    static void toggle() {
        if (!checked.remove(focus)) checked.add(focus);
    }

    static void act(ActionRequest action) {
        if (TABS.contains(action.key())) {
            show(TABS.indexOf(action.key()));
        } else if (OPTIONS.get(tab).contains(action.key())) {
            focus = action.key();
            toggle();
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
