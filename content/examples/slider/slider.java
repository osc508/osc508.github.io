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
import java.util.HashMap;
import java.util.List;
import java.util.Map;

class Mixer {
    static final List<String> SLIDERS = List.of("Master", "Music", "Effects");
    static final int STEP = 5;
    static final int WIDTH = 35;

    static final Map<String, Integer> volume =
            new HashMap<>(Map.of("Master", 80, "Music", 50, "Effects", 65));
    static int focus = 0;

    static final Client client = new Client("mixer", Mixer::write).onAction(Mixer::act);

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
                var name = SLIDERS.get(focus);
                switch (data) {
                    case "\u001b[C", "\u001b[A" -> // Right and Up
                            change(name, volume.get(name) + STEP);
                    case "\u001b[D", "\u001b[B" -> // Left and Down
                            change(name, volume.get(name) - STEP);
                    case "\u001b[H", "\u001b[1~" -> change(name, 0); // Home
                    case "\u001b[F", "\u001b[4~" -> change(name, 100); // End
                    case "\t" -> focus = (focus + 1) % SLIDERS.size();
                    case "\u001b[Z" -> // Shift+Tab
                            focus = (focus + SLIDERS.size() - 1) % SLIDERS.size();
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
        var sliders = new ArrayList<Element>();
        for (var name : SLIDERS) {
            sliders.add(
                    new Element(Role.SLIDER, name)
                            .label(name) // without the number
                            .num(volume.get(name))
                            .min(0)
                            .max(100)
                            .step(STEP)
                            .actions(ActionName.INCREMENT, ActionName.DECREMENT)
                            .bounds(new Bounds(0, sliders.size() + 1, WIDTH, 1)));
        }
        var root = new Element(Role.GROUP, "mixer").label("Volume").children(sliders);
        return new Tree(root).focus(SLIDERS.get(focus));
    }

    static void draw() {
        write("\u001b[H\u001b[JVolume\r\n");
        for (var name : SLIDERS) {
            var style = name.equals(SLIDERS.get(focus)) ? "\u001b[7m" : "";
            var filled = volume.get(name) / STEP;
            var bar = "=".repeat(filled) + "O" + "-".repeat(20 - filled);
            write(style + "%-9s%s %3d%%".formatted(name, bar, volume.get(name)) + "\u001b[0m\r\n");
        }
        if (client.wanted()) client.publish(describe());
    }

    static void change(String name, int number) {
        volume.put(name, Math.clamp(number, 0, 100));
    }

    static void act(ActionRequest action) {
        var step = action.name() == ActionName.INCREMENT ? STEP : -STEP;
        change(action.key(), volume.get(action.key()) + step);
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
