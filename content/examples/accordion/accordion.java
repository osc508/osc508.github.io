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
    record Section(String name, List<String> settings) {}

    static final List<Section> SECTIONS =
            List.of(
                    new Section("Appearance", List.of("Dark theme", "Compact rows")),
                    new Section("Editor", List.of("Word wrap", "Line numbers")),
                    new Section("Privacy", List.of("Crash reports", "Usage statistics")));

    // The settings that are on, and the sections that are open.
    static final Set<String> on = new HashSet<>(Set.of("Word wrap"));
    static String focus = "Appearance";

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
                switch (data) {
                    case " " -> toggle(focus);
                    case "\r" -> { // Enter
                        if (isSection(focus)) toggle(focus);
                    }
                    case "\t" -> move(1);
                    case "\u001b[Z" -> move(-1); // Shift+Tab
                }
            }
        } finally {
            client.close(Duration.ZERO);
            while (!client.drained()) client.feed(read());
            write("\u001b[?25h\u001b[?1049l");
            stty("sane");
        }
    }

    // What's on the screen: the headings, and the settings in open sections.
    static List<String> rows() {
        var shown = new ArrayList<String>();
        for (var section : SECTIONS) {
            shown.add(section.name);
            if (on.contains(section.name)) shown.addAll(section.settings);
        }
        return shown;
    }

    static boolean isSection(String row) {
        return SECTIONS.stream().anyMatch(section -> section.name.equals(row));
    }

    // Describes the screen to screen readers. Runs after every frame.
    static Tree describe() {
        var children = new ArrayList<Element>();
        for (var section : SECTIONS) {
            var name = section.name;
            var isOpen = on.contains(name);
            var button =
                    new Element(Role.BUTTON, name)
                            .label(name) // without the arrow in front of it
                            .expanded(isOpen)
                            .actions(
                                    ActionName.CLICK,
                                    isOpen ? ActionName.COLLAPSE : ActionName.EXPAND)
                            .bounds(new Bounds(0, rows().indexOf(name) + 1, name.length() + 2, 1));
            var heading = new Element(Role.HEADING, name + " heading").level(1);
            children.add(heading.children(List.of(button)));
            if (isOpen) {
                var checkboxes = section.settings.stream().map(Settings::describeSetting).toList();
                var panel = name + " settings";
                button.controls(panel);
                children.add(new Element(Role.REGION, panel).label(name).children(checkboxes));
            }
        }
        var root = new Element(Role.GROUP, "root").label("Settings").children(children);
        return new Tree(root).focus(focus);
    }

    static Element describeSetting(String setting) {
        return new Element(Role.CHECKBOX, setting)
                .label(setting)
                .checked(on.contains(setting))
                .actions(ActionName.CLICK)
                .bounds(new Bounds(2, rows().indexOf(setting) + 1, setting.length() + 4, 1));
    }

    static void draw() {
        write("\u001b[H\u001b[JSettings\r\n");
        for (var row : rows()) {
            var isOn = on.contains(row);
            var indent = isSection(row) ? "" : "  ";
            var mark = isSection(row) ? (isOn ? "▾" : "▸") : (isOn ? "[x]" : "[ ]");
            var style = row.equals(focus) ? "\u001b[7m" : "";
            write(indent + style + mark + " " + row + "\u001b[0m\r\n");
        }
        if (client.wanted()) client.publish(describe());
    }

    static void move(int step) {
        var shown = rows();
        focus = shown.get((shown.indexOf(focus) + step + shown.size()) % shown.size());
    }

    // Opens or closes a section, or changes a setting.
    static void toggle(String key) {
        if (!on.remove(key)) on.add(key);
    }

    static void act(ActionRequest action) {
        focus = action.key();
        if (action.name() == ActionName.CLICK) toggle(focus);
        else if (action.name() == ActionName.EXPAND) on.add(focus);
        else on.remove(focus);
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
