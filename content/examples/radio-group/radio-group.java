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

class Installer {
    static final List<String> OPTIONS = List.of("Typical", "Minimal", "Custom");

    static int checked = 0;
    static boolean onButton = false; // or else the focus is on the checked option
    static String status = "";

    static final Client client = new Client("installer", Installer::write).onAction(Installer::act);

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
        var radios = new ArrayList<Element>();
        for (int i = 0; i < OPTIONS.size(); i++) {
            var option = OPTIONS.get(i);
            radios.add(
                    new Element(Role.RADIO, option)
                            .label(option) // without the brackets around the *
                            .checked(i == checked)
                            .pos(i + 1)
                            .size(OPTIONS.size())
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(0, i + 1, option.length() + 4, 1)));
        }
        var group = new Element(Role.RADIO_GROUP, "type").label("Install type").children(radios);
        var button =
                new Element(Role.BUTTON, "next")
                        .label("Next")
                        .actions(ActionName.CLICK)
                        .bounds(new Bounds(0, 5, 8, 1));
        var result = new Element(Role.STATUS, "status").value(status);
        var root =
                new Element(Role.GROUP, "root")
                        .label("Installer")
                        .children(List.of(group, button, result));
        return new Tree(root).focus(onButton ? "next" : OPTIONS.get(checked));
    }

    static void draw() {
        write("\u001b[H\u001b[JInstall type\r\n");
        for (int i = 0; i < OPTIONS.size(); i++) {
            var style = i == checked && !onButton ? "\u001b[7m" : "";
            var mark = i == checked ? "*" : " ";
            write(style + "(" + mark + ") " + OPTIONS.get(i) + "\u001b[0m\r\n");
        }
        write("\r\n" + (onButton ? "\u001b[7m" : "") + "[ Next ]\u001b[0m\r\n\r\n" + status);
        // The hidden cursor follows the focus.
        write("\u001b[" + (onButton ? 6 : checked + 2) + ";2H");
        if (client.wanted()) client.publish(describe());
    }

    static void check(int i) {
        checked = i;
        onButton = false;
        status = "";
    }

    static void next() {
        // A real program would go to the next step.
        status = "Chosen: " + OPTIONS.get(checked);
    }

    // Space does nothing on an option, because the one with the focus is always checked.
    static void press(String key) {
        if (key.equals("\t") || key.equals("\u001b[Z")) { // Tab and Shift+Tab
            onButton = !onButton;
        } else if (onButton) {
            if (key.equals(" ") || key.equals("\r")) next(); // Space and Enter
        } else if (key.equals("\u001b[A") || key.equals("\u001b[D")) { // Up and Left
            check((checked + OPTIONS.size() - 1) % OPTIONS.size());
        } else if (key.equals("\u001b[B") || key.equals("\u001b[C")) { // Down and Right
            check((checked + 1) % OPTIONS.size());
        }
    }

    static void act(ActionRequest action) {
        if (action.key().equals("next")) next();
        else check(OPTIONS.indexOf(action.key()));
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
