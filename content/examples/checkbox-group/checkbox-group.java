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

class Request {
    static final List<String> OPTIONS =
            List.of("Follow redirects", "Verify certificates", "Send cookies", "Use a proxy");

    static final Set<String> checked =
            new HashSet<>(List.of("Follow redirects", "Verify certificates"));
    static int focus = 0;

    static final Client client =
            new Client("request", Request::write).onAction(action -> toggle(action.key()));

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
                    case " " -> toggle(OPTIONS.get(focus));
                    case "\t" -> focus = (focus + 1) % OPTIONS.size();
                    case "\u001b[Z" -> // Shift+Tab
                            focus = (focus + OPTIONS.size() - 1) % OPTIONS.size();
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
        var checkboxes = new ArrayList<Element>();
        for (var option : OPTIONS) {
            checkboxes.add(
                    new Element(Role.CHECKBOX, option)
                            .label(option) // without the brackets around the x
                            .checked(checked.contains(option))
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(0, checkboxes.size() + 1, option.length() + 4, 1)));
        }
        var root = new Element(Role.GROUP, "request").label("Request options").children(checkboxes);
        return new Tree(root).focus(OPTIONS.get(focus));
    }

    static void draw() {
        write("\u001b[H\u001b[JRequest options\r\n");
        for (var option : OPTIONS) {
            var style = option.equals(OPTIONS.get(focus)) ? "\u001b[7m" : "";
            var mark = checked.contains(option) ? "x" : " ";
            write(style + "[" + mark + "] " + option + "\u001b[0m\r\n");
        }
        if (client.wanted()) client.publish(describe());
    }

    static void toggle(String option) {
        if (!checked.remove(option)) checked.add(option);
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
