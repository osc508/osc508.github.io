import io.github.osc508.ActionName;
import io.github.osc508.Bounds;
import io.github.osc508.Client;
import io.github.osc508.Element;
import io.github.osc508.Role;
import io.github.osc508.Tree;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

class Server {
    static boolean running = false;

    static final Client client = new Client("server", Server::write).onAction(action -> press());

    public static void main(String[] args) throws IOException, InterruptedException {
        stty("raw -echo");
        write("\u001b[?1049h"); // the alternate screen
        client.start();
        byte[] buffer = new byte[4096];
        try {
            while (true) {
                draw();
                int length = System.in.read(buffer);
                if (length < 0) break;
                if (client.feed(buffer, 0, length)) continue; // a message from the terminal
                String key = new String(buffer, 0, length, StandardCharsets.UTF_8);
                if (key.contains("\u0003")) break; // Ctrl+C
                if (key.equals(" ") || key.equals("\r")) press(); // Space and Enter
            }
        } finally {
            client.close(Duration.ZERO);
            while (!client.drained()) {
                int length = System.in.read(buffer);
                if (length < 0) break;
                client.feed(buffer, 0, length);
            }
            write("\u001b[?1049l");
            stty("sane");
        }
    }

    // Describes the screen to screen readers. Runs after every frame.
    static Tree describe() {
        Element button = new Element(Role.BUTTON, "server") // the key stays the same when the label changes
                .label(label())
                .actions(ActionName.CLICK)
                .bounds(new Bounds(0, 0, label().length() + 4, 1));
        Element root = new Element(Role.GROUP, "root").label("Dev server").children(button);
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

    // Java can't read one key at a time by itself.
    static void stty(String settings) throws IOException, InterruptedException {
        new ProcessBuilder("sh", "-c", "stty " + settings + " < /dev/tty").inheritIO().start().waitFor();
    }
}
