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

class Processes {
    static final List<String> COLUMNS = List.of("Name", "PID", "CPU", "Memory");
    static final List<List<String>> PROCESSES =
            List.of(
                    List.of("node", "4812", "38.2%", "512 MB"),
                    List.of("postgres", "917", "12.5%", "264 MB"),
                    List.of("redis-server", "933", "4.1%", "38 MB"),
                    List.of("nginx", "1204", "2.7%", "19 MB"),
                    List.of("python3", "5530", "1.9%", "141 MB"),
                    List.of("sshd", "702", "0.3%", "8 MB"),
                    List.of("cron", "688", "0.1%", "3 MB"),
                    List.of("bash", "5127", "0.0%", "6 MB"));
    static final int ROWS = 5; // how many processes fit on the screen

    static int current = 0;
    static int top = 0; // the first process on the screen

    static final Client client =
            new Client("processes", Processes::write).onAction(Processes::act);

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
                    case "\u001b[H" -> move(0); // Home
                    case "\u001b[F" -> move(PROCESSES.size() - 1); // End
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
        var headers = new ArrayList<Element>();
        for (int col = 0; col < COLUMNS.size(); col++) {
            var column = COLUMNS.get(col);
            headers.add(new Element(Role.COLUMN_HEADER, column).label(column).row(0).col(col));
        }
        var rows = new ArrayList<Element>();
        rows.add(new Element(Role.ROW, "headers").row(0).children(headers));
        for (int i = top; i < top + ROWS; i++) { // only the processes on the screen
            var process = PROCESSES.get(i);
            var pid = process.get(1);
            var cells = new ArrayList<Element>();
            for (int col = 0; col < COLUMNS.size(); col++) {
                var role = col == 0 ? Role.ROW_HEADER : Role.GRID_CELL;
                cells.add(
                        new Element(role, pid + " " + COLUMNS.get(col))
                                .label(process.get(col))
                                .row(i + 1)
                                .col(col));
            }
            var values = String.format("CPU %s, memory %s", process.get(2), process.get(3));
            rows.add(
                    new Element(Role.ROW, pid)
                            .label(process.get(0))
                            .description("PID " + pid + ", " + values)
                            .selected(i == current)
                            .pos(i + 1)
                            .size(PROCESSES.size())
                            .row(i + 1)
                            .actions(ActionName.CLICK)
                            .bounds(new Bounds(0, i - top + 2, 42, 1))
                            .children(cells));
        }
        var grid =
                new Element(Role.GRID, "processes")
                        .label("Processes")
                        .rows(PROCESSES.size() + 1) // with the headers
                        .cols(COLUMNS.size())
                        .children(rows);
        var root = new Element(Role.GROUP, "root").label("Process viewer").children(grid);
        return new Tree(root).focus(PROCESSES.get(current).get(1));
    }

    static void draw() {
        write("\u001b[H\u001b[J┌─ Processes ────────────────────────────┐\r\n");
        line(" ", COLUMNS);
        for (int i = top; i < top + ROWS; i++) {
            line(i == current ? ">" : " ", PROCESSES.get(i));
        }
        write("└────────────────────────────────────────┘\r\n");
        if (client.wanted()) client.publish(describe());
    }

    static void line(String marker, List<String> cells) {
        write("│ " + marker + " ");
        write(String.format("%-14s%6s%7s%8s", cells.toArray()));
        write("  │\r\n");
    }

    static void move(int to) {
        current = Math.max(0, Math.min(to, PROCESSES.size() - 1));
        top = Math.max(current - ROWS + 1, Math.min(top, current)); // scrolls it into view
    }

    static void act(ActionRequest action) {
        move(PROCESSES.stream().map(process -> process.get(1)).toList().indexOf(action.key()));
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
