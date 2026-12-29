import io.github.osc508.ActionName;
import io.github.osc508.Bounds;
import io.github.osc508.Client;
import io.github.osc508.Element;
import io.github.osc508.Role;
import io.github.osc508.Tree;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

class Button {
    static boolean running = false;

    static final Client client = new Client("server", Button::write).onAction(action -> press());

    public static void main(String[] args) throws IOException, InterruptedException {
        stty("raw -echo");
        write("\u001b[?1049h"); // the alternate screen
        client.start();
        try {
            while (true) {
                draw();
                var data = read();
                if (client.feed(data)) continue; // a message from the terminal
                if (data.contains("\u0003")) break; // Ctrl+C
                if (data.equals(" ") || data.equals("\r")) press(); // Space and Enter
            }
        } finally {
            client.close(Duration.ZERO);
            while (!client.drained()) client.feed(read());
            write("\u001b[?1049l");
            stty("sane");
        }
    }

    // Describes the screen to screen readers. Runs after every frame.
    static Tree describe() {
        var button =
                new Element(Role.BUTTON, "server") // the key stays the same when the label changes
                        .label(label())
                        .actions(ActionName.CLICK)
                        .bounds(new Bounds(0, 0, label().length() + 4, 1));
        var root = new Element(Role.GROUP, "root").label("Dev server").children(button);
        return new Tree(root).focus("server");
    }

    static String label() {
        return running ? "Stop server" : "Start server";
    }

    static void draw() {
        write("\u001b[H\u001b[J\u001b[7m[ " + label() + " ]\u001b[0m\u001b[1;3H");
        if (client.wanted()) client.publish(describe());
    }

    static void press() {
        running = !running;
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
