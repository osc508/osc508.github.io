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

class Alarm {
    static final List<String> NAMES = List.of("Hours", "Minutes");
    static final int[] HIGHEST = {23, 59};
    static final int WIDTH = 13;

    static final int[] values = {7, 30};
    static int focus = 0;

    static final Client client = new Client("alarm", Alarm::write).onAction(Alarm::act);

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
                    case "\t", "\u001b[Z" -> focus = 1 - focus; // Tab, Shift+Tab
                    case "\u001b[A" -> change(1); // Up
                    case "\u001b[B" -> change(-1); // Down
                    case "\u001b[5~" -> change(5); // Page Up
                    case "\u001b[6~" -> change(-5); // Page Down
                    case "\u001b[H" -> values[focus] = 0; // Home
                    case "\u001b[F" -> values[focus] = HIGHEST[focus]; // End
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
        var children = new ArrayList<Element>();
        for (var i = 0; i < NAMES.size(); i++) {
            children.add(
                    new Element(Role.SPIN_BUTTON, NAMES.get(i))
                            .label(NAMES.get(i))
                            .num(values[i]) // a number, so without the zero in "07"
                            .min(0)
                            .max(HIGHEST[i])
                            .step(1)
                            .actions(ActionName.INCREMENT, ActionName.DECREMENT)
                            .bounds(new Bounds(0, i + 1, WIDTH, 1)));
        }
        var root = new Element(Role.GROUP, "alarm").label("Alarm").children(children);
        return new Tree(root).focus(NAMES.get(focus));
    }

    static void draw() {
        write("\u001b[H\u001b[JAlarm\r\n");
        for (var i = 0; i < NAMES.size(); i++) {
            var style = i == focus ? "\u001b[7m" : "";
            write(style + "%-9s[%02d]\u001b[0m\r\n".formatted(NAMES.get(i), values[i]));
        }
        if (client.wanted()) client.publish(describe());
    }

    // Goes around at both ends: after 59 comes 0.
    static void change(int step) {
        values[focus] = Math.floorMod(values[focus] + step, HIGHEST[focus] + 1);
    }

    static void act(ActionRequest action) {
        focus = NAMES.indexOf(action.key());
        change(action.name() == ActionName.INCREMENT ? 1 : -1);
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
