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

class Garden {
    static final List<String> RULES =
            List.of(
                    "Welcome to the community garden.",
                    "Each plot is 3 metres by 4.",
                    "Plots are given out in March.",
                    "Water your plot in the morning.",
                    "The shed has tools for everybody.",
                    "Clean the tools before you put them back.",
                    "Compost goes in the green bin.",
                    "Dogs have to stay on a lead.",
                    "The gate closes at sunset.",
                    "Bring your own gloves and seeds.",
                    "Harvest day is in early September.",
                    "Questions? Ask Kim at plot 7.");
    static final int ROWS = 5; // how many lines fit on the screen
    static final int WIDTH = 42;
    static final int LAST = RULES.size() - ROWS; // the furthest that it scrolls

    static int top = 0; // the first line on the screen
    static int current = 0; // the line that the user is on
    static boolean onScrollbar = false; // whether the focus is there instead of in the text

    static final Client client = new Client("garden", Garden::write).onAction(Garden::act);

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
                press(data);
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
        for (int i = 0; i < ROWS; i++) {
            lines.add(
                    new Element(Role.TEXT, "line " + (top + i + 1))
                            .label(RULES.get(top + i))
                            .bounds(new Bounds(0, i, WIDTH, 1)));
        }
        var shown = "Lines %d to %d of %d".formatted(top + 1, top + ROWS, RULES.size());
        var panel =
                new Element(Role.GROUP, "rules")
                        .label("Rules")
                        .description(shown)
                        .actions(ActionName.SCROLL_UP, ActionName.SCROLL_DOWN)
                        .bounds(new Bounds(0, 0, WIDTH, ROWS))
                        .children(lines);
        var scrollbar =
                new Element(Role.SCROLLBAR, "scrollbar")
                        .label("Rules")
                        .num(top)
                        .min(0)
                        .max(LAST)
                        .step(1)
                        .controls("rules")
                        .actions(ActionName.INCREMENT, ActionName.DECREMENT)
                        .bounds(new Bounds(WIDTH + 1, 0, 1, ROWS));
        var root = new Element(Role.REGION, "root").label("Garden").children(panel, scrollbar);
        return new Tree(root).focus(onScrollbar ? "scrollbar" : "line " + (current + 1));
    }

    static void draw() {
        write("\u001b[H\u001b[J");
        var thumb = top * 3 / LAST; // it's two rows high
        for (int i = 0; i < ROWS; i++) {
            var line = String.format("%-" + WIDTH + "s", RULES.get(top + i));
            var style = !onScrollbar && top + i == current ? "\u001b[7m" : "";
            var bar = i == thumb || i == thumb + 1 ? "█" : "│";
            var colour = onScrollbar ? "\u001b[36m" : "";
            write(style + line + "\u001b[0m " + colour + bar + "\u001b[0m\r\n");
        }
        if (client.wanted()) client.publish(describe());
    }

    // Moves the focus this many lines, and scrolls if the new one isn't on the screen.
    static void move(int lines) {
        current = Math.clamp(current + lines, 0, RULES.size() - 1);
        top = Math.clamp(top, Math.max(current - ROWS + 1, 0), current);
    }

    // Scrolls this many lines, and keeps the current line on the screen.
    static void scroll(int lines) {
        top = Math.clamp(top + lines, 0, LAST);
        current = Math.clamp(current, top, top + ROWS - 1);
    }

    static void press(String key) {
        if (key.equals("\t") || key.equals("\u001b[Z")) { // Tab and Shift+Tab
            onScrollbar = !onScrollbar;
        }
        var lines =
                switch (key) {
                    case "\u001b[A" -> -1; // Up
                    case "\u001b[B" -> 1; // Down
                    case "\u001b[5~" -> -ROWS; // Page Up
                    case "\u001b[6~" -> ROWS; // Page Down
                    case "\u001b[H" -> -RULES.size(); // Home
                    case "\u001b[F" -> RULES.size(); // End
                    default -> 0;
                };
        if (onScrollbar) scroll(lines);
        else move(lines);
    }

    static void act(ActionRequest action) {
        if (action.name() == ActionName.SCROLL_UP) scroll(-ROWS);
        else if (action.name() == ActionName.SCROLL_DOWN) scroll(ROWS);
        else scroll(action.name() == ActionName.INCREMENT ? 1 : -1);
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
