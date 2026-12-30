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

class Agent {
    static final List<String> OUTPUT = List.of("24 tests passed", "1 test failed: login redirect");

    static boolean isOpen = false;

    static final Client client = new Client("agent", Agent::write).onAction(Agent::act);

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
                if (data.equals(" ") || data.equals("\r")) isOpen = !isOpen; // Space and Enter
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
        var call =
                new Element(Role.BUTTON, "call")
                        .label("Ran npm test") // without the arrow in front of it
                        .expanded(isOpen)
                        .actions(ActionName.CLICK, isOpen ? ActionName.COLLAPSE : ActionName.EXPAND)
                        .bounds(new Bounds(0, 0, 14, 1));
        var children = new ArrayList<>(List.of(call));
        if (isOpen) {
            call.controls("output");
            var lines = new ArrayList<Element>();
            for (var line : OUTPUT) {
                lines.add(
                        new Element(Role.TEXT, line)
                                .label(line)
                                .bounds(new Bounds(2, lines.size() + 1, line.length(), 1)));
            }
            children.add(new Element(Role.GROUP, "output").label("Output").children(lines));
        }
        var root = new Element(Role.GROUP, "root").label("Coding agent").children(children);
        return new Tree(root).focus("call");
    }

    static void draw() {
        var arrow = isOpen ? "▾" : "▸";
        write("\u001b[H\u001b[J\u001b[7m" + arrow + " Ran npm test\u001b[0m\r\n");
        if (isOpen) {
            for (var line : OUTPUT) write("  " + line + "\r\n");
        }
        if (client.wanted()) client.publish(describe());
    }

    static void act(ActionRequest action) {
        if (action.name() == ActionName.CLICK) isOpen = !isOpen;
        else isOpen = action.name() == ActionName.EXPAND;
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
