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
import java.util.HashSet;
import java.util.List;
import java.util.Set;

class Files {
    static final List<String> FILES =
            List.of("README.md", "package.json", "src/app.ts", "src/login.ts", "src/theme.ts");

    static final Set<String> checked = new HashSet<>(List.of("package.json"));
    static int current = 0;

    static final Client client =
            new Client("files", Files::write).onAction(action -> toggle(action.key()));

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
                    case " " -> toggle(FILES.get(current));
                    case "\u001b[A" -> current = Math.max(current - 1, 0); // Up
                    case "\u001b[B" -> current = Math.min(current + 1, FILES.size() - 1); // Down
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
        var options = new ArrayList<Element>();
        for (int i = 0; i < FILES.size(); i++) {
            var file = FILES.get(i);
            options.add(
                    new Element(Role.OPTION, file)
                            .label(file) // without the brackets around the x
                            .selected(i == current) // the option that the user is on
                            .checked(checked.contains(file)) // whether its box is ticked
                            .pos(i + 1)
                            .size(FILES.size())
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(0, i + 1, file.length() + 6, 1)));
        }
        var root = new Element(Role.LISTBOX, "files").label("Files to commit").children(options);
        return new Tree(root).focus(FILES.get(current));
    }

    static void draw() {
        write("\u001b[H\u001b[JFiles to commit\r\n");
        for (int i = 0; i < FILES.size(); i++) {
            var marker = i == current ? ">" : " ";
            var mark = checked.contains(FILES.get(i)) ? "x" : " ";
            write(marker + " [" + mark + "] " + FILES.get(i) + "\r\n");
        }
        if (client.wanted()) client.publish(describe());
    }

    static void toggle(String file) {
        if (!checked.remove(file)) checked.add(file);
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
