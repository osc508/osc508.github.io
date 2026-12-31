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

class ReleaseNotes {
    /** A note, with the notes under it. */
    record Note(String text, Note... notes) {}

    record Version(String name, Note... notes) {}

    /** The versions, with the newest one first. */
    static final List<Version> VERSIONS =
            List.of(
                    new Version(
                            "Version 2.1",
                            new Note("Search looks inside attachments"),
                            new Note(
                                    "Sync is faster",
                                    new Note("Only changed notes are sent"),
                                    new Note("Photos wait for Wi-Fi")),
                            new Note("Dark mode follows the system")),
                    new Version(
                            "Version 2.0",
                            new Note("Notes can be pinned"),
                            new Note(
                                    "Notes can be exported",
                                    new Note("As Markdown"),
                                    new Note("As PDF"))));

    static int current = 0;
    static int row; // the next row to describe

    static final Client client = new Client("release-notes", ReleaseNotes::write);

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
                    case "\u001b[C" -> // Right
                            current = Math.min(current + 1, VERSIONS.size() - 1);
                    case "\u001b[D" -> // Left
                            current = Math.max(current - 1, 0);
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
        return new Element(role).label(text).bounds(new Bounds(col, row, text.length(), 1));
    }

    // Describes the screen to screen readers. Runs after every frame.
    static Tree describe() {
        var version = VERSIONS.get(current);
        var name = version.name();
        var heading =
                new Element(Role.HEADING, name)
                        .label(name)
                        .level(1)
                        .bounds(new Bounds(0, 0, name.length(), 1));
        row = 2;
        var root =
                new Element(Role.REGION, "notes")
                        .label("Release Notes")
                        .children(heading, list(version.notes(), 2));
        return new Tree(root).focus(name);
    }

    // Describes a list of notes. The notes under a note are a list inside its item.
    static Element list(Note[] notes, int col) {
        var items = new ArrayList<Element>();
        for (var note : notes) {
            var children = new ArrayList<Element>();
            children.add(part(Role.TEXT, note.text(), col, row++));
            if (note.notes().length > 0) children.add(list(note.notes(), col + 2));
            items.add(
                    new Element(Role.LIST_ITEM, note.text())
                            .pos(items.size() + 1)
                            .size(notes.length)
                            .children(children));
        }
        return new Element(Role.LIST).children(items);
    }

    static void draw() {
        var version = VERSIONS.get(current);
        write("\u001b[H\u001b[J\u001b[1m" + version.name() + "\u001b[0m\r\n\r\n");
        drawNotes(version.notes(), "");
        if (client.wanted()) client.publish(describe());
    }

    static void drawNotes(Note[] notes, String indent) {
        for (var note : notes) {
            write(indent + "- " + note.text() + "\r\n");
            drawNotes(note.notes(), indent + "  ");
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
