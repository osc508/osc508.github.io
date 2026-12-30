use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{Action, ActionKind, ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const FILES: [&str; 3] = ["app.ts", "login.ts", "menu.ts"];
/// Each item in the menu, with a key that chooses it and what the status says then.
const ITEMS: [(&str, &str, &str); 3] =
    [("Open", "o", "Opened"), ("Stage", "s", "Staged"), ("Discard", "d", "Discarded")];
const HINT: &str = "Press m for a menu";

#[derive(Default)]
struct App {
    file: usize,         // the current one
    item: Option<usize>, // the current one in the menu, or None when it's closed
    status: String,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let describe_file = |(i, name): (usize, &&str)| Element {
            label: Some(name.to_string()),
            selected: Some(i == self.file),
            pos: Some(i + 1),
            size: Some(FILES.len()),
            actions: vec![ActionName::Focus, ActionName::ShowContextMenu],
            bounds: Some(Bounds { col: 0, row: i as u16 + 1, cols: 24, rows: 1 }),
            ..Element::new(Role::Option, *name)
        };
        let list = Element {
            label: Some("Files".into()),
            description: Some(HINT.into()),
            children: FILES.iter().enumerate().map(describe_file).collect(),
            ..Element::new(Role::Listbox, "files")
        };
        let status =
            Element { value: Some(self.status.clone()), ..Element::new(Role::Status, "status") };
        let mut children = vec![list];
        if self.item.is_some() {
            children.push(self.describe_menu());
        }
        children.push(status);
        Tree {
            root: Element {
                label: Some("Changes".into()),
                children,
                ..Element::new(Role::Group, "root")
            },
            focus: self.item.map_or(FILES[self.file], |item| ITEMS[item].0).into(),
            ..Tree::default()
        }
    }

    fn describe_menu(&self) -> Element {
        let top = self.file as u16 + 2;
        let describe_item = |(i, (label, key, _)): (usize, &(&str, &str, &str))| Element {
            label: Some(label.to_string()),
            description: Some(key.to_string()),
            pos: Some(i + 1),
            size: Some(ITEMS.len()),
            actions: vec![ActionName::Click],
            bounds: Some(Bounds { col: 7, row: top + i as u16 + 1, cols: 13, rows: 1 }),
            ..Element::new(Role::MenuItem, *label)
        };
        Element {
            label: Some("Actions".into()),
            actions: vec![ActionName::Dismiss],
            bounds: Some(Bounds { col: 6, row: top, cols: 15, rows: ITEMS.len() as u16 + 2 }),
            children: ITEMS.iter().enumerate().map(describe_item).collect(),
            ..Element::new(Role::Menu, "menu")
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J┌─ Files ──────────────┐\r\n");
        for (i, name) in FILES.iter().enumerate() {
            let marker = if i == self.file { ">" } else { " " };
            print!("│ {marker} {name:<18} │\r\n");
        }
        print!("└──────────────────────┘\r\n");
        print!("{HINT}\r\n{}", self.status);
        if let Some(item) = self.item {
            let top = self.file + 2;
            draw_at(6, top, "┌─────────────┐");
            for (i, (label, key, _)) in ITEMS.iter().enumerate() {
                let style = if i == item { "\x1b[7m" } else { "" };
                draw_at(6, top + i + 1, &format!("│{style} {label:<10}{key} \x1b[0m│"));
            }
            draw_at(6, top + ITEMS.len() + 1, "└─────────────┘");
        }
        // Leaves the terminal's own cursor on the current item, although it's hidden.
        match self.item {
            Some(item) => draw_at(8, self.file + item + 3, ""),
            None => draw_at(4, self.file + 1, ""),
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn up(&mut self) {
        match self.item {
            Some(item) => self.item = Some((item + ITEMS.len() - 1) % ITEMS.len()),
            None => self.file = self.file.saturating_sub(1),
        }
    }

    fn down(&mut self) {
        match self.item {
            Some(item) => self.item = Some((item + 1) % ITEMS.len()),
            None => self.file = (self.file + 1).min(FILES.len() - 1),
        }
    }

    fn open_menu(&mut self) {
        self.item = Some(0);
        self.status.clear();
    }

    fn choose(&mut self, item: usize) {
        self.status = format!("{} {}", ITEMS[item].2, FILES[self.file]);
        self.item = None; // closes the menu, which moves the focus back to the file
    }

    fn on_key(&mut self, key: &[u8]) {
        match (key, self.item) {
            (b"\x1b[A", _) => self.up(),
            (b"\x1b[B", _) => self.down(),
            (b"m", None) => self.open_menu(),
            (_, None) => {}
            (b"\x1b", _) => self.item = None,         // Escape
            (b"\r", Some(item)) => self.choose(item), // Enter
            _ => {
                if let Some(item) = ITEMS.iter().position(|item| item.1.as_bytes() == key) {
                    self.choose(item);
                }
            }
        }
    }

    fn on_action(&mut self, action: Action) {
        if let Some(file) = FILES.iter().position(|name| *name == action.key) {
            self.file = file;
            self.item = None;
        }
        match action.kind {
            ActionKind::Dismiss => self.item = None,
            ActionKind::ShowContextMenu => self.open_menu(),
            ActionKind::Click => {
                if let Some(item) = ITEMS.iter().position(|item| item.0 == action.key) {
                    self.choose(item);
                }
            }
            _ => {}
        }
    }
}

fn draw_at(col: usize, row: usize, text: &str) {
    print!("\x1b[{};{}H{text}", row + 1, col + 1);
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("changes");
    let mut app = App::default();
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
            b"" | b"\x03" => break, // Ctrl+C
            key => app.on_key(key),
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
