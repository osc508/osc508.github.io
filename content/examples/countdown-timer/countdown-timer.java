import io.github.osc508.ActionName;
import io.github.osc508.Bounds;
import io.github.osc508.Client;
import io.github.osc508.Element;
import io.github.osc508.Role;
import io.github.osc508.Tree;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

class Tea {
    static final int LENGTH = 20; // seconds
    static final long GAP = TimeUnit.SECONDS.toNanos(1); // between two ticks

    static int left = LENGTH;
    static boolean isRunning = false;
    static long due; // when the next tick is, while it's running
    static String focus = "start";
    static String status = "";

    static final BlockingQueue<String> inputs = new LinkedBlockingQueue<>();
    static final Client client =
            new Client("tea", Tea::write).onAction(action -> press(action.key()));

    public static void main(String[] args) throws IOException, InterruptedException {
        stty("raw -echo");
        write("\u001b[?1049h\u001b[?25l"); // the alternate screen, without a cursor
        client.start();
        var reader = new Thread(Tea::readInput);
        reader.setDaemon(true);
        reader.start();
        try {
            while (true) {
                draw();
                var wait = isRunning ? due - System.nanoTime() : Long.MAX_VALUE;
                var data = inputs.poll(wait, TimeUnit.NANOSECONDS);
                if (data == null) { // nothing was typed in that time
                    tick();
                    continue;
                }
                if (client.feed(data)) continue; // a message from the terminal
                if (data.contains("\u0003")) break; // Ctrl+C
                switch (data) {
                    case "\t", "\u001b[Z" -> // Tab and Shift+Tab
                            focus = focus.equals("start") ? "reset" : "start";
                    case " ", "\r" -> press(focus); // Space and Enter
                    case "t" -> client.announce(spoken());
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
        var timer = // it isn't live, or the user would hear every second
                new Element(Role.TIMER, "timer")
                        .label("Tea")
                        .value(clock())
                        .bounds(new Bounds(0, 0, 9, 1));
        var start =
                new Element(Role.BUTTON, "start")
                        .label(isRunning ? "Pause" : "Start")
                        .actions(ActionName.CLICK)
                        .bounds(new Bounds(0, 2, 9, 1));
        var reset =
                new Element(Role.BUTTON, "reset")
                        .label("Reset")
                        .actions(ActionName.CLICK)
                        .bounds(new Bounds(10, 2, 9, 1));
        var result = new Element(Role.STATUS, "status").value(status);
        var root =
                new Element(Role.GROUP, "root")
                        .label("Kitchen timer")
                        .children(timer, start, reset, result);
        return new Tree(root).focus(focus);
    }

    // The time that's left, for the screen.
    static String clock() {
        return "%d:%02d".formatted(left / 60, left % 60);
    }

    // The time that's left, in words.
    static String spoken() {
        return left == 1 ? "1 second left" : left + " seconds left";
    }

    static void draw() {
        var start = focus.equals("start") ? "\u001b[7m" : "";
        var reset = focus.equals("reset") ? "\u001b[7m" : "";
        write("\u001b[H\u001b[JTea  " + clock() + "\r\n\r\n");
        write(start + (isRunning ? "[ Pause ]" : "[ Start ]") + "\u001b[0m ");
        write(reset + "[ Reset ]\u001b[0m\r\n\r\n" + status);
        if (client.wanted()) client.publish(describe());
    }

    // Runs every second.
    static void tick() {
        left--;
        due += GAP;
        if (left == 10) client.announce(spoken());
        if (left == 0) {
            isRunning = false;
            status = "Your tea is ready";
        }
    }

    static void press(String key) {
        if (key.equals("start") && isRunning) {
            isRunning = false; // pauses it
            return;
        }
        if (key.equals("reset") || left == 0) {
            left = LENGTH;
            status = "";
        }
        isRunning = key.equals("start");
        due = System.nanoTime() + GAP;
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
