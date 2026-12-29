use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const COLUMNS: [&str; 4] = ["Name", "Email", "City", "Orders"];
const WIDTHS: [usize; 4] = [11, 18, 8, 6];
const CUSTOMERS: [[&str; 4]; 5] = [
    ["Ada Berg", "ada@example.com", "Oslo", "12"],
    ["Kim Lee", "kim@example.com", "Seoul", "3"],
    ["Noor Khan", "noor@example.com", "Lahore", "27"],
    ["Sam Cole", "sam@example.com", "Leeds", "8"],
    ["Tove Lind", "tove@example.com", "Umea", "1"],
];

/// The current cell, without counting the headers.
#[derive(Default)]
struct App {
    row: usize,
    col: usize,
}

fn key(row: usize, col: usize) -> String {
    format!("{} {}", CUSTOMERS[row][0], COLUMNS[col])
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let headers = COLUMNS.iter().enumerate().map(|(col, &column)| Element {
            label: Some(column.into()),
            row: Some(0),
            col: Some(col),
            ..Element::new(Role::ColumnHeader, column)
        });
        let mut rows = vec![Element {
            row: Some(0),
            children: headers.collect(),
            ..Element::new(Role::Row, "headers")
        }];
        for (r, customer) in CUSTOMERS.iter().enumerate() {
            let cells = customer.iter().enumerate().map(|(c, &text)| {
                let role = if c == 0 { Role::RowHeader } else { Role::GridCell };
                let x = 2 + WIDTHS[..c].iter().sum::<usize>();
                Element {
                    label: Some(text.into()),
                    selected: Some((r, c) == (self.row, self.col)),
                    row: Some(r + 1), // the headers are row 0
                    col: Some(c),
                    actions: vec![ActionName::Click],
                    bounds: Some(Bounds {
                        col: x as u16,
                        row: r as u16 + 2,
                        cols: WIDTHS[c] as u16,
                        rows: 1,
                    }),
                    ..Element::new(role, key(r, c))
                }
            });
            rows.push(Element {
                row: Some(r + 1),
                children: cells.collect(),
                ..Element::new(Role::Row, customer[0])
            });
        }
        let grid = Element {
            label: Some("Customers".into()),
            rows: Some(CUSTOMERS.len() + 1), // with the headers
            cols: Some(COLUMNS.len()),
            children: rows,
            ..Element::new(Role::Grid, "customers")
        };
        Tree {
            root: Element {
                label: Some("Database viewer".into()),
                children: vec![grid],
                ..Element::new(Role::Group, "root")
            },
            focus: key(self.row, self.col).into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J┌─ Customers ─────────────────────────────────┐\r\n");
        line(&COLUMNS, None);
        for (r, customer) in CUSTOMERS.iter().enumerate() {
            line(customer, (r == self.row).then_some(self.col));
        }
        print!("└─────────────────────────────────────────────┘\r\n");
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn go_to(&mut self, row: usize, col: usize) {
        self.row = row.min(CUSTOMERS.len() - 1);
        self.col = col.min(COLUMNS.len() - 1);
    }
}

fn line(cells: &[&str; 4], current: Option<usize>) {
    print!("│ ");
    for (c, (text, width)) in cells.iter().zip(WIDTHS).enumerate() {
        if current == Some(c) {
            print!("\x1b[7m{text:<width$}\x1b[0m");
        } else {
            print!("{text:<width$}");
        }
    }
    print!(" │\r\n");
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("customers");
    let mut app = App::default();
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            for r in 0..CUSTOMERS.len() {
                for c in 0..COLUMNS.len() {
                    if action.key == key(r, c) {
                        app.go_to(r, c);
                    }
                }
            }
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b"\x1b[A" => app.go_to(app.row.saturating_sub(1), app.col), // Up
            b"\x1b[B" => app.go_to(app.row + 1, app.col),               // Down
            b"\x1b[C" => app.go_to(app.row, app.col + 1),               // Right
            b"\x1b[D" => app.go_to(app.row, app.col.saturating_sub(1)), // Left
            b"\x1b[H" => app.go_to(app.row, 0),                         // Home
            b"\x1b[F" => app.go_to(app.row, COLUMNS.len()),             // End
            b"" | b"\x03" => break,                                      // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
