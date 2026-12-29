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
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

class Updater {
    static final int WIDTH = 40; // of the bar on the screen
    static final int SIZE = 5; // of the part that moves while the length isn't known
    static final long GAP = 250; // milliseconds between two frames

    static String status = "";
    static int percent = 0;
    static int frames = 0; // since the install started

    static final BlockingQueue<String> inputs = new LinkedBlockingQueue<>();
    static final Client client = new Client("updater", Updater::write).onAction(action -> update());

    public static void main(String[] args) throws IOException, InterruptedException {
        stty("raw -echo");
        write("\u001b[?1049h\u001b[?25l"); // the alternate screen, without a cursor
        client.start();
        var reader = new Thread(Updater::readInput);
        reader.setDaemon(true);
        reader.start();
        try {
            while (true) {
                draw();
                var data = inputs.poll(isBusy() ? GAP : Long.MAX_VALUE, TimeUnit.MILLISECONDS);
                if (data == null) {
                    tick();
                    continue;
                }
                if (client.feed(data)) continue; // a message from the terminal
                if (data.contains("\u0003")) break; // Ctrl+C
                if (data.equals(" ") || data.equals("\r")) update(); // Space and Enter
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
        children.add(
                new Element(Role.BUTTON, "update")
                        .label("Update")
                        .actions(ActionName.CLICK)
                        .bounds(new Bounds(0, 0, 10, 1)));
        // Says what's happening, but not how far along it is.
        children.add(
                new Element(Role.STATUS, "status")
                        .value(status)
                        .bounds(new Bounds(0, 2, WIDTH, 1)));
        if (status.equals("Downloading")) {
            children.add(
                    new Element(Role.PROGRESS_BAR, "download")
                            .label("Download")
                            .num(percent)
                            .min(0)
                            .max(100)
                            .bounds(new Bounds(0, 3, WIDTH, 1)));
        }
        if (status.equals("Installing")) {
            // Without a number, because nobody knows how long it takes.
            children.add(
                    new Element(Role.PROGRESS_BAR, "install")
                            .label("Install")
                            .bounds(new Bounds(0, 3, WIDTH, 1)));
        }
        var root = new Element(Role.GROUP, "root").label("Updater").children(children);
        return new Tree(root).focus("update");
    }

    // The bar on the screen.
    static String bar() {
        if (status.equals("Downloading")) {
            int full = percent * WIDTH / 100;
            return "#".repeat(full) + "-".repeat(WIDTH - full) + " " + percent + "%";
        }
        if (status.equals("Installing")) {
            int start = frames % (WIDTH - SIZE + 1);
            return "-".repeat(start) + "#".repeat(SIZE) + "-".repeat(WIDTH - SIZE - start);
        }
        return "";
    }

    static void draw() {
        write("\u001b[H\u001b[J\u001b[7m[ Update ]\u001b[0m\r\n\r\n" + status + "\r\n" + bar());
        if (client.wanted()) client.publish(describe());
    }

    static boolean isBusy() {
        return status.equals("Downloading") || status.equals("Installing");
    }

    static void update() {
        if (isBusy()) return;
        status = "Downloading";
        percent = 0;
        frames = 0;
    }

    // Runs several times a second while there's something to wait for.
    static void tick() {
        if (percent < 100) {
            percent += 2;
        } else if (status.equals("Downloading")) {
            // Shows 100% for one frame first, so that it's read out.
            status = "Installing";
        } else {
            frames++;
            if (frames == 20) status = "Update installed";
        }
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
