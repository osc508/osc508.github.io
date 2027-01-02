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

class Raven {
    // The start of The Raven, by Edgar Allan Poe
    static final List<String> POEM =
            List.of(
                    "Once upon a midnight dreary, while I pondered, weak and weary,",
                    "Over many a quaint and curious volume of forgotten lore—",
                    "While I nodded, nearly napping, suddenly there came a tapping,",
                    "As of some one gently rapping, rapping at my chamber door.",
                    "“’Tis some visitor,” I muttered, “tapping at my chamber door—",
                    "Only this and nothing more.”",
                    "Ah, distinctly I remember it was in the bleak December;",
                    "And each separate dying ember wrought its ghost upon the floor.",
                    "Eagerly I wished the morrow;—vainly I had sought to borrow",
                    "From my books surcease of sorrow—sorrow for the lost Lenore—",
                    "For the rare and radiant maiden whom the angels name Lenore—",
                    "Nameless here for evermore.",
                    "And the silken, sad, uncertain rustling of each purple curtain",
                    "Thrilled me—filled me with fantastic terrors never felt before;",
                    "So that now, to still the beating of my heart, I stood repeating",
                    "“’Tis some visitor entreating entrance at my chamber door—",
                    "Some late visitor entreating entrance at my chamber door;—",
                    "This it is and nothing more.”",
                    "Presently my soul grew stronger; hesitating then no longer,",
                    "“Sir,” said I, “or Madam, truly your forgiveness I implore;",
                    "But the fact is I was napping, and so gently you came rapping,",
                    "And so faintly you came tapping, tapping at my chamber door,",
                    "That I scarce was sure I heard you”—here I opened wide the door;—",
                    "Darkness there and nothing more.");
    static final int ROWS = 8; // how many lines fit on the screen
    static final int WIDTH = 66;
    static final int LAST = POEM.size() - ROWS; // the furthest that it scrolls

    static int top = 0; // the first line on the screen
    static int current = 0; // the line that the user is on

    static final Client client = new Client("raven", Raven::write).onAction(Raven::act);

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

    // Describes the whole poem to screen readers, with the lines that are out of view.
    static Tree describe() {
        var lines = new ArrayList<Element>();
        for (int i = 0; i < POEM.size(); i++) {
            var line =
                    new Element(Role.TEXT, "line " + (i + 1))
                            .label(POEM.get(i))
                            .actions(ActionName.SCROLL_INTO_VIEW);
            // Only a line that's on the screen has a place there.
            if (i >= top && i < top + ROWS) line.bounds(new Bounds(0, i - top, WIDTH, 1));
            lines.add(line);
        }
        var shown = "Lines %d to %d of %d".formatted(top + 1, top + ROWS, POEM.size());
        var root =
                new Element(Role.REGION, "root")
                        .label("The Raven")
                        .description(shown)
                        .actions(ActionName.SCROLL_UP, ActionName.SCROLL_DOWN)
                        .bounds(new Bounds(0, 0, WIDTH, ROWS))
                        .children(lines);
        return new Tree(root).focus("line " + (current + 1));
    }

    static void draw() {
        write("\u001b[H\u001b[J");
        for (int i = top; i < top + ROWS; i++) {
            write((i == current ? "\u001b[7m" : "") + POEM.get(i) + "\u001b[0m\r\n");
        }
        if (client.wanted()) client.publish(describe());
    }

    // Scrolls as little as it takes to show a line.
    static void show(int line) {
        top = Math.max(line - ROWS + 1, Math.min(top, line));
    }

    // Moves the focus this many lines, and scrolls if the new one isn't on the screen.
    static void move(int lines) {
        current = Math.clamp(current + lines, 0, POEM.size() - 1);
        show(current);
    }

    // Scrolls this many lines, and keeps the focus on the screen.
    static void scroll(int lines) {
        top = Math.clamp(top + lines, 0, LAST);
        current = Math.clamp(current, top, top + ROWS - 1);
    }

    static void press(String key) {
        move(
                switch (key) {
                    case "\u001b[A" -> -1; // Up
                    case "\u001b[B" -> 1; // Down
                    case "\u001b[5~" -> -ROWS; // Page Up
                    case "\u001b[6~" -> ROWS; // Page Down
                    case "\u001b[H" -> -POEM.size(); // Home
                    case "\u001b[F" -> POEM.size(); // End
                    default -> 0;
                });
    }

    static void act(ActionRequest action) {
        if (action.name() == ActionName.SCROLL_INTO_VIEW) {
            // A screen reader has got to this line. The focus stays where it is.
            show(Integer.parseInt(action.key().substring("line ".length())) - 1);
        } else {
            scroll(action.name() == ActionName.SCROLL_UP ? -ROWS : ROWS);
        }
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
