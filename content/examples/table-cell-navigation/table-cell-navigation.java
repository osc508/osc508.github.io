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

class Customers {
    static final List<String> COLUMNS = List.of("Name", "Email", "City", "Orders");
    static final int[] WIDTHS = {11, 18, 8, 6};
    static final List<List<String>> CUSTOMERS =
            List.of(
                    List.of("Ada Berg", "ada@example.com", "Oslo", "12"),
                    List.of("Kim Lee", "kim@example.com", "Seoul", "3"),
                    List.of("Noor Khan", "noor@example.com", "Lahore", "27"),
                    List.of("Sam Cole", "sam@example.com", "Leeds", "8"),
                    List.of("Tove Lind", "tove@example.com", "Umea", "1"));

    static int row = 0; // the current cell, without counting the headers
    static int col = 0;

    static final Client client =
            new Client("customers", Customers::write).onAction(Customers::act);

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
                    case "\u001b[A" -> move(row - 1, col); // Up
                    case "\u001b[B" -> move(row + 1, col); // Down
                    case "\u001b[C" -> move(row, col + 1); // Right
                    case "\u001b[D" -> move(row, col - 1); // Left
                    case "\u001b[H" -> move(row, 0); // Home
                    case "\u001b[F" -> move(row, COLUMNS.size() - 1); // End
                }
            }
        } finally {
            client.close(Duration.ZERO);
            while (!client.drained()) client.feed(read());
            write("\u001b[?25h\u001b[?1049l");
            stty("sane");
        }
    }

    static String key(int r, int c) {
        return CUSTOMERS.get(r).get(0) + " " + COLUMNS.get(c);
    }

    // Describes the screen to screen readers. Runs after every frame.
    static Tree describe() {
        var headers = new ArrayList<Element>();
        for (int c = 0; c < COLUMNS.size(); c++) {
            var column = COLUMNS.get(c);
            headers.add(new Element(Role.COLUMN_HEADER, column).label(column).row(0).col(c));
        }
        var rows = new ArrayList<Element>();
        rows.add(new Element(Role.ROW, "headers").row(0).children(headers));
        for (int r = 0; r < CUSTOMERS.size(); r++) {
            var customer = CUSTOMERS.get(r);
            var cells = new ArrayList<Element>();
            int x = 2;
            for (int c = 0; c < COLUMNS.size(); c++) {
                cells.add(
                        new Element(c == 0 ? Role.ROW_HEADER : Role.GRID_CELL, key(r, c))
                                .label(customer.get(c))
                                .selected(r == row && c == col)
                                .row(r + 1) // the headers are row 0
                                .col(c)
                                .actions(ActionName.CLICK)
                                .bounds(new Bounds(x, r + 2, WIDTHS[c], 1)));
                x += WIDTHS[c];
            }
            rows.add(new Element(Role.ROW, customer.get(0)).row(r + 1).children(cells));
        }
        var grid =
                new Element(Role.GRID, "customers")
                        .label("Customers")
                        .rows(CUSTOMERS.size() + 1) // with the headers
                        .cols(COLUMNS.size())
                        .children(rows);
        var root = new Element(Role.GROUP, "root").label("Database viewer").children(grid);
        return new Tree(root).focus(key(row, col));
    }

    static void draw() {
        write("\u001b[H\u001b[J┌─ Customers ─────────────────────────────────┐\r\n");
        line(COLUMNS, -1);
        for (int r = 0; r < CUSTOMERS.size(); r++) {
            line(CUSTOMERS.get(r), r == row ? col : -1);
        }
        write("└─────────────────────────────────────────────┘\r\n");
        if (client.wanted()) client.publish(describe());
    }

    static void line(List<String> cells, int current) {
        write("│ ");
        for (int c = 0; c < cells.size(); c++) {
            var text = String.format("%-" + WIDTHS[c] + "s", cells.get(c));
            write(c == current ? "\u001b[7m" + text + "\u001b[0m" : text);
        }
        write(" │\r\n");
    }

    static void move(int toRow, int toCol) {
        row = Math.max(0, Math.min(toRow, CUSTOMERS.size() - 1));
        col = Math.max(0, Math.min(toCol, COLUMNS.size() - 1));
    }

    static void act(ActionRequest action) {
        for (int r = 0; r < CUSTOMERS.size(); r++) {
            for (int c = 0; c < COLUMNS.size(); c++) {
                if (key(r, c).equals(action.key())) move(r, c);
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
