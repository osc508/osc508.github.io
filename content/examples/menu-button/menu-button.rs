use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{Action, ActionKind, ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const ITEMS: [&str; 3] = ["File", "Folder", "Link"];

#[derive(Default)]
struct App {
    item: Option<usize>, // the current one in the menu, or None when it's closed
    status: String,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let is_open = self.item.is_some();
        let button = Element {
            label: Some("New".into()),
            expanded: Some(is_open),
            controls: if is_open { vec!["menu".into()] } else { vec![] },
            actions: vec![ActionName::Click],
            bounds: Some(Bounds { col: 0, row: 0, cols: 9, rows: 1 }),
            ..Element::new(Role::Button, "new")
        };
        let status =
            Element { value: Some(self.status.clone()), ..Element::new(Role::Status, "status") };
        Tree {
            root: Element {
                label: Some("File manager".into()),
                children: if is_open {
                    vec![button, describe_menu(), status]
                } else {
                    vec![button, status]
                },
                ..Element::new(Role::Group, "root")
            },
            focus: self.item.map_or("new", |item| ITEMS[item]).into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J{}", highlight("[ New v ]".into(), self.item.is_none()));
        draw_at(0, 7, &self.status);
        if let Some(item) = self.item {
            draw_at(0, 1, "┌──────────┐");
            for (i, label) in ITEMS.iter().enumerate() {
                let text = highlight(format!(" {label:<9}"), i == item);
                draw_at(0, i + 2, &format!("│{text}│"));
            }
            draw_at(0, ITEMS.len() + 2, "└──────────┘");
        }
        // Leaves the terminal's own cursor on the current item, although it's hidden.
        draw_at(2, self.item.map_or(0, |item| item + 2), "");
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn open_menu(&mut self, item: usize) {
        self.item = Some(item);
        self.status.clear();
    }

    fn choose(&mut self, item: usize) {
        self.status = format!("{} created", ITEMS[item]);
        self.item = None; // closes the menu, which moves the focus back to the button
    }

    fn on_key(&mut self, key: &[u8]) {
        match (key, self.item) {
            (b"\r" | b" " | b"\x1b[B", None) => self.open_menu(0), // Enter, Space and Down
            (b"\x1b[A", None) => self.open_menu(ITEMS.len() - 1),  // Up
            (b"\x1b[A", Some(item)) => self.item = Some((item + ITEMS.len() - 1) % ITEMS.len()),
            (b"\x1b[B", Some(item)) => self.item = Some((item + 1) % ITEMS.len()),
            (b"\r" | b" ", Some(item)) => self.choose(item),
            (b"\x1b", _) => self.item = None, // Escape
            _ => {}
        }
    }

    fn on_action(&mut self, action: Action) {
        if let Some(item) = ITEMS.iter().position(|label| *label == action.key) {
            self.choose(item);
        } else if self.item.is_none() && action.kind == ActionKind::Click {
            self.open_menu(0);
        } else {
            self.item = None;
        }
    }
}

fn describe_menu() -> Element {
    let describe_item = |(i, label): (usize, &&str)| Element {
        label: Some(label.to_string()),
        pos: Some(i + 1),
        size: Some(ITEMS.len()),
        actions: vec![ActionName::Click],
        bounds: Some(Bounds { col: 1, row: i as u16 + 2, cols: 10, rows: 1 }),
        ..Element::new(Role::MenuItem, *label)
    };
    Element {
        label: Some("New".into()),
        actions: vec![ActionName::Dismiss],
        bounds: Some(Bounds { col: 0, row: 1, cols: 12, rows: ITEMS.len() as u16 + 2 }),
        children: ITEMS.iter().enumerate().map(describe_item).collect(),
        ..Element::new(Role::Menu, "menu")
    }
}

fn highlight(text: String, is_current: bool) -> String {
    if is_current { format!("\x1b[7m{text}\x1b[0m") } else { text }
}

fn draw_at(col: usize, row: usize, text: &str) {
    print!("\x1b[{};{}H{text}", row + 1, col + 1);
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("files");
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
