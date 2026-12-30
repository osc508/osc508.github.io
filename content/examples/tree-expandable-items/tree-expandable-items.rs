use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{Action, ActionKind, ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

struct File {
    name: &'static str,
    folder: Option<usize>, // the number of the folder it's in
    open: Option<bool>,    // None for a file
}

const fn file(name: &'static str, folder: Option<usize>) -> File {
    File { name, folder, open: None }
}

const fn folder(name: &'static str, folder: Option<usize>) -> File {
    File { name, folder, open: Some(false) }
}

struct App {
    files: [File; 10],
    current: usize,
    status: String,
}

impl App {
    /// The files and folders on the screen, which are the ones in open folders.
    fn rows(&self) -> Vec<usize> {
        (0..self.files.len()).filter(|&i| self.is_shown(i)).collect()
    }

    fn is_shown(&self, i: usize) -> bool {
        self.files[i]
            .folder
            .is_none_or(|folder| self.files[folder].open == Some(true) && self.is_shown(folder))
    }

    fn level(&self, i: usize) -> usize {
        self.files[i].folder.map_or(1, |folder| self.level(folder) + 1)
    }

    /// Describes what's in a folder. What's in an open folder goes inside its element.
    fn describe_items(&self, folder: Option<usize>) -> Vec<Element> {
        let rows = self.rows();
        let inside: Vec<usize> = (0..self.files.len())
            .filter(|&i| self.files[i].folder == folder)
            .collect();
        let describe_item = |(index, &i): (usize, &usize)| {
            let file = &self.files[i];
            let row = rows.iter().position(|&shown| shown == i).unwrap_or(0) as u16 + 1;
            let mut actions = vec![ActionName::Click];
            if let Some(open) = file.open {
                actions.push(if open { ActionName::Collapse } else { ActionName::Expand });
            }
            Element {
                label: Some(file.name.into()),
                expanded: file.open,
                selected: Some(i == self.current),
                level: Some(self.level(i)),
                pos: Some(index + 1),
                size: Some(inside.len()),
                actions,
                bounds: Some(Bounds { col: 0, row, cols: 26, rows: 1 }),
                children: match file.open {
                    Some(true) => self.describe_items(Some(i)),
                    _ => vec![],
                },
                ..Element::new(Role::TreeItem, file.name)
            }
        };
        inside.iter().enumerate().map(describe_item).collect()
    }

    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let tree = Element {
            label: Some("Files".into()),
            children: self.describe_items(None),
            ..Element::new(Role::Tree, "files")
        };
        let status = Element {
            value: Some(self.status.clone()),
            ..Element::new(Role::Status, "status")
        };
        Tree {
            root: Element {
                label: Some("File explorer".into()),
                children: vec![tree, status],
                ..Element::new(Role::Group, "root")
            },
            focus: self.files[self.current].name.into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J┌─ Files ────────────────┐\r\n");
        for i in self.rows() {
            let marker = if i == self.current { ">" } else { " " };
            let icon = match self.files[i].open {
                None => " ",
                Some(true) => "-",
                Some(false) => "+",
            };
            let indent = "  ".repeat(self.level(i) - 1);
            let text = format!("{indent}{icon} {}", self.files[i].name);
            print!("│ {marker} {text:<20} │\r\n");
        }
        print!("└────────────────────────┘\r\n");
        print!("{}", self.status);
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn step(&mut self, step: isize) {
        let rows = self.rows();
        let row = rows.iter().position(|&i| i == self.current).unwrap_or(0);
        self.current = rows[row.saturating_add_signed(step).min(rows.len() - 1)];
    }

    fn right(&mut self) {
        match self.files[self.current].open {
            None => {}
            Some(true) => self.step(1), // to the first file in the folder
            Some(false) => self.files[self.current].open = Some(true),
        }
    }

    fn left(&mut self) {
        let file = &mut self.files[self.current];
        if file.open == Some(true) {
            file.open = Some(false);
        } else if let Some(folder) = file.folder {
            self.current = folder;
        }
    }

    fn enter(&mut self) {
        let file = &mut self.files[self.current];
        match file.open {
            None => self.status = format!("Opened {}", file.name),
            Some(open) => file.open = Some(!open),
        }
    }

    fn on_action(&mut self, action: Action) {
        let Some(i) = self.files.iter().position(|file| file.name == action.key) else {
            return;
        };
        self.current = i;
        match action.kind {
            ActionKind::Expand => self.files[i].open = Some(true),
            ActionKind::Collapse => self.files[i].open = Some(false),
            _ => self.enter(),
        }
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("files");
    let mut app = App {
        files: [
            folder("src", None),
            folder("components", Some(0)),
            file("button.tsx", Some(1)),
            file("menu.tsx", Some(1)),
            file("app.ts", Some(0)),
            file("login.ts", Some(0)),
            folder("tests", None),
            file("login.test.ts", Some(6)),
            file("package.json", None),
            file("README.md", None),
        ],
        current: 0,
        status: String::new(),
    };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            app.on_action(action);
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b"\x1b[A" => app.step(-1),         // Up
            b"\x1b[B" => app.step(1),          // Down
            b"\x1b[C" => app.right(),          // Right
            b"\x1b[D" => app.left(),           // Left
            b"\x1b[H" => app.step(isize::MIN), // Home
            b"\x1b[F" => app.step(isize::MAX), // End
            b"\r" => app.enter(),              // Enter
            b"" | b"\x03" => break,            // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
