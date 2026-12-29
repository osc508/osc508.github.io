use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const COMMITS: [(&str, &str, &str); 10] = [
    ("4e0e2c1", "Ada", "Fix login redirect"),
    ("c5ff174", "Sam", "Add dark mode"),
    ("91b3d07", "Ada", "Speed up search"),
    ("e27a6f5", "Kim", "Update the install guide"),
    ("0d48c9b", "Sam", "Remove unused icons"),
    ("7fa15e2", "Kim", "Sort invoices by date"),
    ("b60c83d", "Ada", "Handle empty passwords"),
    ("3c9e7a4", "Sam", "Translate the menu"),
    ("a8d2f16", "Kim", "Cache profile pictures"),
    ("5b71e0c", "Ada", "Create the project"),
];
const ROWS: usize = 5; // how many commits fit on the screen

#[derive(Default)]
struct App {
    current: usize,
    top: usize, // the first commit on the screen
    status: String,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let options = (self.top..self.top + ROWS) // only the commits on the screen
            .map(|i| {
                let (commit, author, message) = COMMITS[i];
                let row = (i - self.top + 1) as u16;
                Element {
                    role: Role::Option,
                    label: Some(message.into()),
                    description: Some(format!("{author}, {commit}")),
                    selected: Some(i == self.current),
                    pos: Some(i + 1),
                    size: Some(COMMITS.len()),
                    actions: vec![ActionName::Click],
                    bounds: Some(Bounds { col: 0, row, cols: 44, rows: 1 }),
                    ..Element::new(commit)
                }
            })
            .collect();
        let listbox = Element {
            role: Role::Listbox,
            label: Some("Commits".into()),
            children: options,
            ..Element::new("commits")
        };
        let status = Element {
            role: Role::Status,
            value: Some(self.status.clone()),
            ..Element::new("status")
        };
        Tree {
            root: Element {
                role: Role::Group,
                label: Some("Commit picker".into()),
                children: vec![listbox, status],
                ..Element::new("root")
            },
            focus: COMMITS[self.current].0.into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J┌─ Commits ────────────────────────────────┐\r\n");
        for i in self.top..self.top + ROWS {
            let (commit, author, message) = COMMITS[i];
            let marker = if i == self.current { ">" } else { " " };
            print!("│ {marker} {commit} {author} {message:<26} │\r\n");
        }
        print!("└──────────────────────────────────────────┘\r\n");
        print!("{}", self.status);
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn go_to(&mut self, i: usize) {
        self.current = i.min(COMMITS.len() - 1);
        // Scrolls it into view.
        self.top = self.top.min(self.current).max((self.current + 1).saturating_sub(ROWS));
    }

    fn pick(&mut self) {
        self.status = format!("Checked out {}", COMMITS[self.current].0);
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("commits");
    let mut app = App::default();
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            if let Some(i) = COMMITS.iter().position(|commit| commit.0 == action.key) {
                app.go_to(i);
                app.pick();
            }
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b"\x1b[A" => app.go_to(app.current.saturating_sub(1)), // Up
            b"\x1b[B" => app.go_to(app.current + 1),               // Down
            b"\x1b[H" => app.go_to(0),                             // Home
            b"\x1b[F" => app.go_to(COMMITS.len()),                 // End
            b"\r" => app.pick(),                                   // Enter
            b"" | b"\x03" => break,                                // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
