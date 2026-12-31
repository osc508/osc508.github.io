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

class Monitor {
    static final List<String> METERS = List.of("CPU", "Memory", "Disk");
    // A real program would ask the system for these. Each line is one reading.
    static final int[][] READINGS = {
        {30, 72, 55},
        {45, 81, 55},
        {38, 92, 56},
        {60, 94, 56},
        {35, 78, 56},
    };
    static final long GAP = TimeUnit.SECONDS.toNanos(3); // between two readings
    static final int HIGH = 90;
    static final int WIDTH = 33;

    static int reading = 0;
    static int focus = 0;

    static final BlockingQueue<String> inputs = new LinkedBlockingQueue<>();
    static final Client client = new Client("monitor", Monitor::write);

    public static void main(String[] args) throws IOException, InterruptedException {
        stty("raw -echo");
        write("\u001b[?1049h\u001b[?25l"); // the alternate screen, without a cursor
        client.start();
        var reader = new Thread(Monitor::readInput);
        reader.setDaemon(true);
        reader.start();
        var due = System.nanoTime() + GAP; // when the next reading is
        try {
            while (true) {
                draw();
                var data = inputs.poll(due - System.nanoTime(), TimeUnit.NANOSECONDS);
                if (data == null) { // nothing was typed in that time
                    reading = (reading + 1) % READINGS.length;
                    due += GAP;
                    continue;
                }
                if (client.feed(data)) continue; // a message from the terminal
                if (data.contains("\u0003")) break; // Ctrl+C
                switch (data) {
                    case "\u001b[A" -> focus = Math.max(focus - 1, 0); // Up
                    case "\u001b[B" -> focus = Math.min(focus + 1, METERS.size() - 1); // Down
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
        for (int i = 0; i < METERS.size(); i++) {
            var meter =
                    new Element(Role.METER, METERS.get(i))
                            .label(METERS.get(i)) // without the number
                            .num(READINGS[reading][i])
                            .min(0)
                            .max(100)
                            .bounds(new Bounds(0, i + 1, WIDTH, 1));
            if (isHigh(i)) meter.description("Almost full"); // it's red on the screen
            children.add(meter);
        }
        children.add(new Element(Role.STATUS, "status").value(status()));
        var root = new Element(Role.GROUP, "root").label("Server").children(children);
        return new Tree(root).focus(METERS.get(focus));
    }

    static boolean isHigh(int i) {
        return READINGS[reading][i] >= HIGH;
    }

    static String status() {
        for (int i = 0; i < METERS.size(); i++) {
            if (isHigh(i)) return METERS.get(i) + " is almost full";
        }
        return "";
    }

    static void draw() {
        write("\u001b[H\u001b[JServer\r\n");
        for (int i = 0; i < METERS.size(); i++) {
            var number = READINGS[reading][i];
            var bar = "#".repeat(number / 5) + "-".repeat(20 - number / 5);
            var style = (i == focus ? "\u001b[7m" : "") + (isHigh(i) ? "\u001b[31m" : "");
            write(style + "%-8s%s %3d%%".formatted(METERS.get(i), bar, number) + "\u001b[0m\r\n");
        }
        write("\r\n" + status());
        if (client.wanted()) client.publish(describe());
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
