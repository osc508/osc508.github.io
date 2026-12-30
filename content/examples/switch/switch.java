import io.github.osc508.ActionName;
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
    static final List<String> SETTINGS = List.of("Line numbers", "Word wrap", "Autosave");
    static final int WIDTH = 23;

    static final Set<String> on = new HashSet<>(List.of("Line numbers"));
    static int focus = 0;

    static final Client client =
            new Client("settings", Settings::write).onAction(action -> toggle(action.key()));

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
                    case " ", "\r" -> toggle(SETTINGS.get(focus));
                    case "\t" -> focus = (focus + 1) % SETTINGS.size();
                    case "\u001b[Z" -> // Shift+Tab
                            focus = (focus + SETTINGS.size() - 1) % SETTINGS.size();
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
        var switches = new ArrayList<Element>();
        for (var setting : SETTINGS) {
            switches.add(
                    new Element(Role.SWITCH, setting)
                            .label(setting) // without "On" or "Off"
                            .checked(on.contains(setting))
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(0, switches.size() + 1, WIDTH, 1)));
        }
        var root = new Element(Role.GROUP, "settings").label("Settings").children(switches);
        return new Tree(root).focus(SETTINGS.get(focus));
    }

    static void draw() {
        write("\u001b[H\u001b[JSettings\r\n");
        for (var setting : SETTINGS) {
            var style = setting.equals(SETTINGS.get(focus)) ? "\u001b[7m" : "";
            var state = on.contains(setting) ? "(  O) On " : "(O  ) Off";
            write(style + "%-14s".formatted(setting) + state + "\u001b[0m\r\n");
        }
        if (client.wanted()) client.publish(describe());
    }

    static void toggle(String setting) {
        if (!on.remove(setting)) on.add(setting);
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
