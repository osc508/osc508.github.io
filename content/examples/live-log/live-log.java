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
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

class Deploy {
    static final List<String> STEPS =
            List.of(
                    "Built in 12 seconds",
                    "All 48 tests passed",
                    "Uploaded 3 files",
                    "Deploy finished");
    static final long GAP = 3000; // milliseconds between two steps

    static final List<String> log = new ArrayList<>();
    static boolean isDeploying = false;

    static final BlockingQueue<String> inputs = new LinkedBlockingQueue<>();
    static final Client client = new Client("deploy", Deploy::write).onAction(action -> deploy());

    public static void main(String[] args) throws IOException, InterruptedException {
        stty("raw -echo");
        write("\u001b[?1049h\u001b[?25l"); // the alternate screen, without a cursor
        client.start();
        var reader = new Thread(Deploy::readInput);
        reader.setDaemon(true);
        reader.start();
        try {
            while (true) {
                draw();
                var data = inputs.poll(isDeploying ? GAP : Long.MAX_VALUE, TimeUnit.MILLISECONDS);
                if (data == null) {
                    tick();
                    continue;
                }
                if (client.feed(data)) continue; // a message from the terminal
                if (data.contains("\u0003")) break; // Ctrl+C
                if (data.equals(" ") || data.equals("\r")) deploy(); // Space and Enter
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
        var lines = new ArrayList<Element>();
        for (int i = 0; i < log.size(); i++) {
            lines.add(
                    new Element(Role.TEXT, "line " + i)
                            .label(log.get(i))
                            .bounds(new Bounds(0, i + 2, log.get(i).length(), 1)));
        }
        var root =
                new Element(Role.GROUP, "root")
                        .label("Website")
                        .children(
                                new Element(Role.BUTTON, "deploy")
                                        .label("Deploy")
                                        .actions(ActionName.CLICK)
                                        .bounds(new Bounds(0, 0, 10, 1)),
                                // It isn't live. Each new line is announced by itself instead.
                                new Element(Role.LOG, "log").label("Progress").children(lines));
        return new Tree(root).focus("deploy");
    }

    static void draw() {
        write("\u001b[H\u001b[J\u001b[7m[ Deploy ]\u001b[0m\r\n");
        for (var line : log) write("\r\n" + line);
        if (client.wanted()) client.publish(describe());
    }

    static void deploy() {
        if (isDeploying) return;
        log.clear();
        isDeploying = true;
    }

    // Runs when a step is done.
    static void tick() {
        var line = STEPS.get(log.size());
        log.add(line);
        client.announce(line);
        isDeploying = log.size() < STEPS.size();
    }

    static void write(String text) {
        System.out.print(text);
        System.out.flush();
    }

    // Reads the keyboard in the background, so that the program can also wait for something else.
    // It ends with Ctrl+C, and then the client reads what's left.
    static void readInput() {
        try {
            var data = "";
            while (!data.contains("\u0003")) {
                data = read();
                inputs.add(data);
            }
        } catch (IOException e) {
            inputs.add("\u0003"); // there's no more input, so the program ends
        }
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
