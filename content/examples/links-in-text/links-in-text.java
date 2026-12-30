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
import java.util.Map;

class Help {
    /** A link, with the text before and after it and the page that it opens. */
    record Paragraph(String before, String link, String after, String opens) {}

    static final Map<String, List<Paragraph>> PAGES =
            Map.of(
                    "Syncing Notes",
                    List.of(
                            new Paragraph(
                                    "Notes sync every hour, and you can ",
                                    "work offline",
                                    " in between.",
                                    "Working Offline"),
                            new Paragraph(
                                    "If two devices changed a note, ",
                                    "choose a version",
                                    " to keep.",
                                    "Choosing A Version")),
                    "Working Offline",
                    List.of(
                            new Paragraph(
                                    "Once you're online, ",
                                    "sync your notes",
                                    " to send your changes.",
                                    "Syncing Notes")),
                    "Choosing A Version",
                    List.of(
                            new Paragraph(
                                    "Both versions stay until you ",
                                    "sync your notes",
                                    " again.",
                                    "Syncing Notes")));

    static String page = "Syncing Notes";
    static int focus = 0; // 0 is the heading, 1 is the first link

    static final Client client =
            new Client("help", Help::write).onAction(action -> follow(action.key()));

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
                var links = PAGES.get(page);
                switch (data) {
                    case "\r" -> {
                        if (focus > 0) follow(links.get(focus - 1).link());
                    }
                    case "\t" -> focus = focus % links.size() + 1;
                    case "\u001b[Z" -> // Shift+Tab
                            focus = focus > 1 ? focus - 1 : links.size();
                }
            }
        } finally {
            client.close(Duration.ZERO);
            while (!client.drained()) client.feed(read());
            write("\u001b[?25h\u001b[?1049l");
            stty("sane");
        }
    }

    // An element for text on the screen.
    static Element part(Role role, String text, int col, int row) {
        return new Element(role, text).label(text).bounds(new Bounds(col, row, text.length(), 1));
    }

    // Describes the screen to screen readers. Runs after every frame.
    static Tree describe() {
        var children = new ArrayList<>(List.of(part(Role.HEADING, page, 0, 0).level(1)));
        for (var p : PAGES.get(page)) {
            var row = children.size() + 1;
            var start = p.before().length();
            children.add(
                    new Element(Role.PARAGRAPH, "row " + row)
                            .children(
                                    part(Role.TEXT, p.before(), 0, row),
                                    part(Role.LINK, p.link(), start, row).actions(ActionName.CLICK),
                                    part(Role.TEXT, p.after(), start + p.link().length(), row)));
        }
        var root = new Element(Role.REGION, "help").label("Help").children(children);
        return new Tree(root).focus(focus > 0 ? PAGES.get(page).get(focus - 1).link() : page);
    }

    static void draw() {
        write("\u001b[H\u001b[J\u001b[1m" + page + "\u001b[0m\r\n\r\n");
        var links = PAGES.get(page);
        for (var p : links) {
            var style = links.indexOf(p) + 1 == focus ? "\u001b[7m" : "\u001b[4m";
            write(p.before() + style + p.link() + "\u001b[0m" + p.after() + "\r\n");
        }
        if (client.wanted()) client.publish(describe());
    }

    // Opens the page that a link is for, and moves to its heading.
    static void follow(String link) {
        for (var p : PAGES.get(page)) {
            if (p.link().equals(link)) {
                page = p.opens();
                focus = 0;
                return;
            }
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
