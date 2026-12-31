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

class Statistics {
    record Day(String name, int visitors) {}

    static final List<Day> DAYS =
            List.of(
                    new Day("Monday", 40),
                    new Day("Tuesday", 62),
                    new Day("Wednesday", 55),
                    new Day("Thursday", 84),
                    new Day("Friday", 71),
                    new Day("Saturday", 23),
                    new Day("Sunday", 12));
    static final String SUMMARY = "Most on Thursday, 84. Fewest on Sunday, 12.";
    static final String TREND = "Response time, down from 180 to 95 ms over the week";
    static final int WIDTH = 30;

    // Everything that the user can move to: the summary, the bars and the small chart below.
    static final List<String> stops = new ArrayList<>();
    static int focus = 0;

    static final Client client = new Client("statistics", Statistics::write);

    public static void main(String[] args) throws IOException, InterruptedException {
        stops.add("summary");
        for (var day : DAYS) stops.add(day.name());
        stops.add("trend");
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
                    case "\u001b[A" -> focus = Math.max(focus - 1, 0); // Up
                    case "\u001b[B" -> focus = Math.min(focus + 1, stops.size() - 1); // Down
                    case "\u001b[H" -> focus = 0; // Home
                    case "\u001b[F" -> focus = stops.size() - 1; // End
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
        var bars = new ArrayList<Element>();
        for (var day : DAYS) {
            var row = bars.size() + 2;
            bars.add(
                    new Element(Role.LIST_ITEM, day.name())
                            .label(day.name() + ", " + day.visitors())
                            .pos(row - 1)
                            .size(DAYS.size())
                            .bounds(new Bounds(0, row, WIDTH, 1)));
        }
        var summary =
                new Element(Role.TEXT, "summary")
                        .label(SUMMARY)
                        .bounds(new Bounds(0, 1, SUMMARY.length(), 1));
        var chart =
                new Element(Role.FIGURE, "chart")
                        .label("Visitors this week")
                        .bounds(new Bounds(0, 0, SUMMARY.length(), DAYS.size() + 2))
                        .children(summary, new Element(Role.LIST, "bars").children(bars));
        var trend =
                new Element(Role.IMAGE, "trend")
                        .label(TREND)
                        .bounds(new Bounds(0, DAYS.size() + 3, WIDTH, 1));
        var root =
                new Element(Role.REGION, "root").label("Website statistics").children(chart, trend);
        return new Tree(root).focus(stops.get(focus));
    }

    static void draw() {
        write("\u001b[H\u001b[JVisitors this week\r\n");
        drawLine("summary", SUMMARY);
        for (var day : DAYS) {
            var name = day.name().substring(0, 3);
            var bar = "#".repeat(day.visitors() / 4);
            drawLine(day.name(), "%s  %-22s%3d".formatted(name, bar, day.visitors()));
        }
        write("\r\n");
        drawLine("trend", "Response time  █▇▇▅▄▂▂  95 ms");
        if (client.wanted()) client.publish(describe());
    }

    static void drawLine(String key, String text) {
        var isCurrent = key.equals(stops.get(focus));
        write(isCurrent ? "\u001b[7m" + text + "\u001b[0m\r\n" : text + "\r\n");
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
