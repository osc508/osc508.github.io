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
import java.util.List;

class Containers {
    static final List<String> CONTAINERS = List.of("Website", "Backend");
    static final List<String> KEYS =
            List.of("website stop", "website pause", "backend stop", "backend pause");

    // Whether each button's container is stopped, or paused.
    static final boolean[] isHalted = new boolean[4];
    static int focus = 0;

    static final Client client =
            new Client("containers", Containers::write)
                    .onAction(action -> press(KEYS.indexOf(action.key())));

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
                    case " ", "\r" -> press(focus); // Space and Enter
                    case "\t" -> focus = (focus + 1) % 4;
                    case "\u001b[Z" -> focus = (focus + 3) % 4; // Shift+Tab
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
        var groups = new ArrayList<Element>();
        for (int i = 0; i < CONTAINERS.size(); i++) {
            groups.add(
                    new Element(Role.GROUP, CONTAINERS.get(i))
                            .label(CONTAINERS.get(i)) // the panel's title, without its border
                            .children(button(i * 2), button(i * 2 + 1))
                            .bounds(new Bounds(0, i * 3, 27, 3)));
        }
        var root = new Element(Role.GROUP, "root").label("Containers").children(groups);
        return new Tree(root).focus(KEYS.get(focus));
    }

    static Element button(int i) {
        return new Element(Role.BUTTON, KEYS.get(i))
                // Not every screen reader says which group the button is in.
                .label(text(i) + " " + CONTAINERS.get(i / 2).toLowerCase())
                .actions(ActionName.CLICK)
                .bounds(new Bounds(2 + i % 2 * 12, i / 2 * 3 + 1, text(i).length() + 4, 1));
    }

    // What's on the button.
    static String text(int i) {
        if (i % 2 == 0) return isHalted[i] ? "Start" : "Stop";
        return isHalted[i] ? "Resume" : "Pause";
    }

    static void draw() {
        write("\u001b[H\u001b[J");
        for (var container : CONTAINERS) {
            write("┌─ " + container + " ───────────────┐\r\n");
            write("│                         │\r\n");
            write("└─────────────────────────┘\r\n");
        }
        for (int i = 0; i < 4; i++) {
            var place = "\u001b[" + (i / 2 * 3 + 2) + ";" + (i % 2 * 12 + 3) + "H";
            var style = i == focus ? "\u001b[7m" : "";
            write(place + style + "[ " + text(i) + " ]\u001b[0m");
        }
        if (client.wanted()) client.publish(describe());
    }

    static void press(int i) {
        isHalted[i] = !isHalted[i];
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
