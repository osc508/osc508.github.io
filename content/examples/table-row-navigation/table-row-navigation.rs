use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const COLUMNS: [&str; 4] = ["Name", "PID", "CPU", "Memory"];
const PROCESSES: [[&str; 4]; 8] = [
    ["node", "4812", "38.2%", "512 MB"],
    ["postgres", "917", "12.5%", "264 MB"],
    ["redis-server", "933", "4.1%", "38 MB"],
    ["nginx", "1204", "2.7%", "19 MB"],
    ["python3", "5530", "1.9%", "141 MB"],
    ["sshd", "702", "0.3%", "8 MB"],
    ["cron", "688", "0.1%", "3 MB"],
    ["bash", "5127", "0.0%", "6 MB"],
];
const ROWS: usize = 5; // how many processes fit on the screen

#[derive(Default)]
struct App {
    current: usize,
    top: usize, // the first process on the screen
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
        for i in self.top..self.top + ROWS {
            // Only the processes on the screen.
            let [name, pid, cpu, memory] = PROCESSES[i];
            let cells = PROCESSES[i].iter().enumerate().map(|(col, &text)| {
                let role = if col == 0 { Role::RowHeader } else { Role::GridCell };
                Element {
                    label: Some(text.into()),
                    row: Some(i + 1),
                    col: Some(col),
                    ..Element::new(role, format!("{pid} {}", COLUMNS[col]))
                }
            });
            let row = (i - self.top + 2) as u16;
            rows.push(Element {
                label: Some(name.into()),
                description: Some(format!("PID {pid}, CPU {cpu}, memory {memory}")),
                selected: Some(i == self.current),
                pos: Some(i + 1),
                size: Some(PROCESSES.len()),
                row: Some(i + 1),
                actions: vec![ActionName::Click],
                bounds: Some(Bounds { col: 0, row, cols: 42, rows: 1 }),
                children: cells.collect(),
                ..Element::new(Role::Row, pid)
            });
        }
        let grid = Element {
            label: Some("Processes".into()),
            rows: Some(PROCESSES.len() + 1), // with the headers
            cols: Some(COLUMNS.len()),
            children: rows,
            ..Element::new(Role::Grid, "processes")
        };
        Tree {
            root: Element {
                label: Some("Process viewer".into()),
                children: vec![grid],
                ..Element::new(Role::Group, "root")
            },
            focus: PROCESSES[self.current][1].into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J┌─ Processes ────────────────────────────┐\r\n");
        line(" ", COLUMNS);
        for i in self.top..self.top + ROWS {
            line(if i == self.current { ">" } else { " " }, PROCESSES[i]);
        }
        print!("└────────────────────────────────────────┘\r\n");
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn go_to(&mut self, i: usize) {
        self.current = i.min(PROCESSES.len() - 1);
        // Scrolls it into view.
        self.top = self.top.min(self.current).max((self.current + 1).saturating_sub(ROWS));
    }
}

fn line(marker: &str, [name, pid, cpu, memory]: [&str; 4]) {
    print!("│ {marker} {name:<14}{pid:>6}{cpu:>7}{memory:>8}  │\r\n");
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("processes");
    let mut app = App::default();
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            if let Some(i) = PROCESSES.iter().position(|process| process[1] == action.key) {
                app.go_to(i);
            }
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b"\x1b[A" => app.go_to(app.current.saturating_sub(1)), // Up
            b"\x1b[B" => app.go_to(app.current + 1),               // Down
            b"\x1b[H" => app.go_to(0),                             // Home
            b"\x1b[F" => app.go_to(PROCESSES.len()),               // End
            b"" | b"\x03" => break,                                // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
