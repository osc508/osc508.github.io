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

class Formatting {
    static final List<String> STYLES = List.of("Bold", "Italic", "Underline");

    static final Set<String> on = new HashSet<>(List.of("Bold"));
    static int focus = 0;

    static final Client client =
            new Client("formatting", Formatting::write).onAction(action -> toggle(action.key()));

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
                    case " ", "\r" -> toggle(STYLES.get(focus));
                    case "\t" -> focus = (focus + 1) % STYLES.size();
                    case "\u001b[Z" -> // Shift+Tab
                            focus = (focus + STYLES.size() - 1) % STYLES.size();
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
        var buttons = new ArrayList<Element>();
        var col = 0;
        for (var style : STYLES) {
            var width = style.length() + 4;
            buttons.add(
                    new Element(Role.BUTTON, style)
                            .label(style) // without the asterisks
                            .pressed(on.contains(style)) // also when it's false
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(col, 1, width, 1)));
            col += width + 1;
        }
        var root = new Element(Role.GROUP, "formatting").label("Formatting").children(buttons);
        return new Tree(root).focus(STYLES.get(focus));
    }

    static void draw() {
        write("\u001b[H\u001b[JFormatting\r\n");
        for (var style : STYLES) {
            var colour = style.equals(STYLES.get(focus)) ? "\u001b[7m" : "";
            var mark = on.contains(style) ? "*" : " ";
            write(colour + "[" + mark + style + mark + "]\u001b[0m ");
        }
        if (client.wanted()) client.publish(describe());
    }

    static void toggle(String style) {
        if (!on.remove(style)) on.add(style);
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
