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
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

class Tasks {
    static final List<String> BUTTONS = List.of("Done", "Move up", "Move down");

    static final List<String> tasks =
            new ArrayList<>(List.of("Water the plants", "Call Sam", "Book a train"));
    static final Set<String> done = new HashSet<>(Set.of("Call Sam"));
    static int task = 0; // the current one in the list
    static int button = 0; // the one in the toolbar that Tab goes to
    static boolean inToolbar = false;

    static final Client client = new Client("tasks", Tasks::write).onAction(Tasks::onAction);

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
                onKey(data);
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
        var buttons = new ArrayList<Element>();
        var col = 0;
        for (var label : BUTTONS) {
            var width = label.length() + 4;
            var element =
                    new Element(Role.BUTTON, label)
                            .label(label)
                            .disabled(!isEnabled(label))
                            .bounds(new Bounds(col, 0, width, 1));
            if (label.equals("Done")) element.pressed(done.contains(tasks.get(task)));
            if (isEnabled(label)) element.actions(ActionName.CLICK);
            buttons.add(element);
            col += width + 1;
        }
        var options = new ArrayList<Element>();
        for (var label : tasks) {
            var i = options.size();
            options.add(
                    new Element(Role.OPTION, label)
                            .label(label)
                            .selected(i == task)
                            .checked(done.contains(label))
                            .pos(i + 1)
                            .size(tasks.size())
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(0, i + 2, label.length() + 6, 1)));
        }
        var root =
                new Element(Role.GROUP, "root")
                        .label("To do")
                        .children(
                                new Element(Role.TOOLBAR, "toolbar").label("Task").children(buttons),
                                new Element(Role.LISTBOX, "tasks").label("Tasks").children(options));
        return new Tree(root).focus(inToolbar ? BUTTONS.get(button) : tasks.get(task));
    }

    static void draw() {
        write("\u001b[H\u001b[J");
        for (var label : BUTTONS) {
            var colour = isEnabled(label) ? "" : "\u001b[2m";
            var highlight = inToolbar && label.equals(BUTTONS.get(button)) ? "\u001b[7m" : "";
            var mark = label.equals("Done") && done.contains(tasks.get(task)) ? "*" : " ";
            write(colour + highlight + "[" + mark + label + mark + "]\u001b[0m ");
        }
        write("\r\n\r\n");
        for (var label : tasks) {
            var isCurrent = label.equals(tasks.get(task));
            var highlight = !inToolbar && isCurrent ? "\u001b[7m" : "";
            var marker = isCurrent ? ">" : " ";
            var mark = done.contains(label) ? "x" : " ";
            write(highlight + marker + " [" + mark + "] " + label + "\u001b[0m\r\n");
        }
        if (client.wanted()) client.publish(describe());
    }

    // The first task can't move up, and the last one can't move down.
    static boolean isEnabled(String label) {
        return switch (label) {
            case "Move up" -> task > 0;
            case "Move down" -> task < tasks.size() - 1;
            default -> true;
        };
    }

    static void press(String label) {
        if (!isEnabled(label)) return;
        var name = tasks.get(task);
        if (label.equals("Done")) {
            if (!done.remove(name)) done.add(name);
        } else {
            var step = label.equals("Move up") ? -1 : 1;
            Collections.swap(tasks, task, task + step);
            task += step;
            // The focus is still on the button, so nothing else says where the task went.
            client.announce(name + ", " + (task + 1) + " of " + tasks.size());
        }
    }

    static void onKey(String key) {
        if (key.equals("\t") || key.equals("\u001b[Z")) { // Tab and Shift+Tab
            inToolbar = !inToolbar;
        } else if (inToolbar) {
            switch (key) {
                case " ", "\r" -> press(BUTTONS.get(button));
                case "\u001b[D" -> button = Math.max(button - 1, 0); // Left
                case "\u001b[C" -> button = Math.min(button + 1, BUTTONS.size() - 1); // Right
                case "\u001b[H", "\u001b[1~" -> button = 0; // Home
                case "\u001b[F", "\u001b[4~" -> button = BUTTONS.size() - 1; // End
            }
        } else {
            switch (key) {
                case "\u001b[A" -> task = Math.max(task - 1, 0); // Up
                case "\u001b[B" -> task = Math.min(task + 1, tasks.size() - 1); // Down
            }
        }
    }

    static void onAction(ActionRequest action) {
        if (tasks.contains(action.key())) {
            task = tasks.indexOf(action.key());
            inToolbar = false;
        } else {
            press(action.key());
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
