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

class Reader {
    /** A part of the document, and the row that it starts on. */
    record Block(int row, Role role, String text) {
        int rows() {
            return text.split("\n").length;
        }

        /** The row after it. */
        int end() {
            return row + rows();
        }

        String key() {
            return "row " + row;
        }
    }

    static final List<Block> BLOCKS =
            List.of(
                    new Block(0, Role.HEADING, "Notes"),
                    new Block(
                            2,
                            Role.PARAGRAPH,
                            "Notes keeps your ideas in one place, and\n"
                                    + "syncs them between your devices."),
                    new Block(5, Role.HEADING, "Install"),
                    new Block(7, Role.CODE, "make install\nnotes login"),
                    new Block(10, Role.NOTE, "Your old notes aren't changed."),
                    new Block(12, Role.HEADING, "Syncing"),
                    new Block(
                            14,
                            Role.PARAGRAPH,
                            "Notes sync every hour, and you can work\noffline in between."),
                    new Block(17, Role.IMAGE, "A laptop and a phone, both connected to a server"));
    static final String DRAWING = "[Laptop] <--> [Server] <--> [Phone]";
    static final int HEIGHT = 12; // how many rows fit on the screen

    static int current = 0;
    static int top = 0; // the first block on the screen

    static final Client client = new Client("reader", Reader::write).onAction(Reader::act);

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
                    case "\u001b[A" -> move(current - 1); // Up
                    case "\u001b[B" -> move(current + 1); // Down
                    case "\u001b[5~" -> pageUp(); // Page Up
                    case "\u001b[6~" -> pageDown(); // Page Down
                    case "\u001b[H" -> move(0); // Home
                    case "\u001b[F" -> move(BLOCKS.size() - 1); // End
                    case "h" -> moveToHeading(1);
                    case "H" -> moveToHeading(-1);
                }
            }
        } finally {
            client.close(Duration.ZERO);
            while (!client.drained()) client.feed(read());
            write("\u001b[?25h\u001b[?1049l");
            stty("sane");
        }
    }

    // The last block that fits on the screen.
    static int last() {
        var i = BLOCKS.size() - 1;
        while (BLOCKS.get(i).end() - BLOCKS.get(top).row() > HEIGHT) i--;
        return i;
    }

    // Describes the screen to screen readers. Runs after every frame.
    static Tree describe() {
        var first = BLOCKS.get(top).row();
        var children = new ArrayList<Element>();
        for (var block : BLOCKS.subList(top, last() + 1)) {
            var element =
                    new Element(block.role(), block.key())
                            .bounds(new Bounds(0, block.row() - first, 50, block.rows()));
            // Code keeps its line breaks. In other text, they're only there to fit the screen.
            if (block.role() == Role.CODE) element.value(block.text());
            else element.label(block.text().replace('\n', ' '));
            if (block.role() == Role.HEADING) element.level(block.row() == 0 ? 1 : 2);
            children.add(element);
        }
        var end = BLOCKS.get(last()).end();
        var document =
                new Element(Role.DOCUMENT, "document")
                        .label("README.md")
                        .description(
                                "Lines %d to %d of %d"
                                        .formatted(first + 1, end, BLOCKS.getLast().end()))
                        .actions(ActionName.SCROLL_UP, ActionName.SCROLL_DOWN)
                        .bounds(new Bounds(0, 0, 50, HEIGHT))
                        .children(children);
        return new Tree(document).focus(BLOCKS.get(current).key());
    }

    static void draw() {
        write("\u001b[H\u001b[J");
        for (var i = top; i <= last(); i++) {
            var block = BLOCKS.get(i);
            var marker = i == current ? "> " : "  ";
            var style =
                    switch (block.role()) {
                        case HEADING -> "\u001b[1m";
                        case CODE -> "\u001b[36m";
                        case NOTE -> "Note: ";
                        default -> "";
                    };
            var text = block.role() == Role.IMAGE ? DRAWING : block.text();
            for (var line : text.split("\n")) write(marker + style + line + "\u001b[0m\r\n");
            write("\r\n");
        }
        if (client.wanted()) client.publish(describe());
    }

    // Moves to a block, and scrolls until all of it is on the screen.
    static void move(int to) {
        current = Math.clamp(to, 0, BLOCKS.size() - 1);
        top = Math.min(top, current);
        while (last() < current) top++;
    }

    // Moves to the next or the previous heading, if there is one.
    static void moveToHeading(int step) {
        for (var i = current + step; i >= 0 && i < BLOCKS.size(); i += step) {
            if (BLOCKS.get(i).role() == Role.HEADING) {
                move(i);
                return;
            }
        }
    }

    static void pageDown() {
        var next = last() + 1;
        if (next < BLOCKS.size()) top = next;
        move(next);
    }

    static void pageUp() {
        var before = Math.max(top - 1, 0);
        top = 0;
        while (last() < before) top++;
        current = top;
    }

    static void act(ActionRequest action) {
        if (action.name() == ActionName.SCROLL_DOWN) pageDown();
        else pageUp();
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
