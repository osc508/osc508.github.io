use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{Action, ActionKind, ActionName, Bounds, Checked, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const MENUS: [(&str, [&str; 3]); 3] = [
    ("File", ["Open", "Rename", "Delete"]),
    ("Edit", ["Cut", "Copy", "Paste"]),
    ("View", ["Hidden Files", "Sort By Name", "Sort By Size"]),
];

struct App {
    menu: usize,         // the current one
    item: Option<usize>, // the current one in the open menu, or None when it's closed
    hidden_files: bool,
    sort: &'static str,
    status: String,
}

/// Items that turn on and off have a role of their own, and so do items that
/// belong together, where only one is on at a time.
fn role_of(label: &str) -> Role {
    match label {
        "Hidden Files" => Role::MenuItemCheckbox,
        _ if label.starts_with("Sort") => Role::MenuItemRadio,
        _ => Role::MenuItem,
    }
}

impl App {
    fn is_checked(&self, label: &str) -> Option<bool> {
        match role_of(label) {
            Role::MenuItemCheckbox => Some(self.hidden_files),
            Role::MenuItemRadio => Some(label == self.sort),
            _ => None,
        }
    }

    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let describe_title = |(i, (label, _)): (usize, &(&str, _))| {
            let is_open = self.item.is_some() && i == self.menu;
            Element {
                label: Some(label.to_string()),
                expanded: Some(is_open),
                controls: if is_open { vec![format!("{label} menu")] } else { vec![] },
                pos: Some(i + 1),
                size: Some(MENUS.len()),
                actions: vec![ActionName::Click],
                bounds: Some(Bounds { col: i as u16 * 6, row: 0, cols: 6, rows: 1 }),
                ..Element::new(Role::MenuItem, *label)
            }
        };
        let menubar = Element {
            label: Some("Main menu".into()),
            children: MENUS.iter().enumerate().map(describe_title).collect(),
            ..Element::new(Role::MenuBar, "menubar")
        };
        let status =
            Element { value: Some(self.status.clone()), ..Element::new(Role::Status, "status") };
        let (title, items) = MENUS[self.menu];
        let mut children = vec![menubar];
        if self.item.is_some() {
            children.push(self.describe_menu());
        }
        children.push(status);
        Tree {
            root: Element {
                label: Some("File manager".into()),
                children,
                ..Element::new(Role::Group, "root")
            },
            focus: self.item.map_or(title, |item| items[item]).into(),
            ..Tree::default()
        }
    }

    fn describe_menu(&self) -> Element {
        let (title, items) = MENUS[self.menu];
        let col = self.menu as u16 * 6;
        let describe_item = |(i, label): (usize, &&str)| Element {
            label: Some(label.to_string()),
            checked: match self.is_checked(label) {
                None => None,
                Some(true) => Some(Checked::True),
                Some(false) => Some(Checked::False),
            },
            pos: Some(i + 1),
            size: Some(items.len()),
            actions: vec![ActionName::Click],
            bounds: Some(Bounds { col: col + 1, row: i as u16 + 2, cols: 18, rows: 1 }),
            ..Element::new(role_of(label), *label)
        };
        Element {
            label: Some(title.into()),
            actions: vec![ActionName::Dismiss],
            bounds: Some(Bounds { col, row: 1, cols: 20, rows: items.len() as u16 + 2 }),
            children: items.iter().enumerate().map(describe_item).collect(),
            ..Element::new(Role::Menu, format!("{title} menu"))
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J");
        for (i, (label, _)) in MENUS.iter().enumerate() {
            print!("{}", highlight(format!(" {label} "), i == self.menu));
        }
        draw_at(0, 7, &self.status);
        let col = self.menu * 6;
        if let Some(item) = self.item {
            let items = MENUS[self.menu].1;
            let line = "─".repeat(18);
            draw_at(col, 1, &format!("┌{line}┐"));
            for (i, label) in items.iter().enumerate() {
                let mark = if self.is_checked(label) == Some(true) { "*" } else { " " };
                let text = highlight(format!(" {mark} {label:<15}"), i == item);
                draw_at(col, i + 2, &format!("│{text}│"));
            }
            draw_at(col, items.len() + 2, &format!("└{line}┘"));
        }
        // Leaves the terminal's own cursor on the current item, although it's hidden.
        draw_at(col + 1, self.item.map_or(0, |item| item + 2), "");
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    /// Down. It opens a closed menu on the first item.
    fn down(&mut self) {
        let length = MENUS[self.menu].1.len();
        self.item = Some(self.item.map_or(0, |item| (item + 1) % length));
        self.status.clear();
    }

    /// Up. It opens a closed menu on the last item.
    fn up(&mut self) {
        let length = MENUS[self.menu].1.len();
        self.item = Some((self.item.unwrap_or(0) + length - 1) % length);
        self.status.clear();
    }

    /// Left and right. An open menu closes, and the one beside it opens.
    fn move_to(&mut self, menu: usize) {
        self.menu = menu % MENUS.len();
        self.item = self.item.map(|_| 0);
    }

    fn choose(&mut self, item: usize) {
        let label = MENUS[self.menu].1[item];
        match role_of(label) {
            Role::MenuItemCheckbox => self.hidden_files = !self.hidden_files,
            Role::MenuItemRadio => self.sort = label,
            _ => {}
        }
        let result = match self.is_checked(label) {
            None => "chosen",
            Some(true) => "on",
            Some(false) => "off",
        };
        self.status = format!("{label} {result}");
        self.item = None; // closes the menu
    }

    fn on_key(&mut self, key: &[u8]) {
        match key {
            b"\x1b[A" => self.up(),
            b"\x1b[B" => self.down(),
            b"\x1b[C" => self.move_to(self.menu + 1), // Right
            b"\x1b[D" => self.move_to(self.menu + MENUS.len() - 1), // Left
            b"\x1b" => self.item = None,              // Escape
            b"\r" | b" " => match self.item {
                None => self.down(),
                Some(item) => self.choose(item),
            },
            _ => {}
        }
    }

    fn on_action(&mut self, action: Action) {
        if let ActionKind::Dismiss = action.kind {
            self.item = None;
        } else if let Some(menu) = MENUS.iter().position(|(label, _)| *label == action.key) {
            let is_open = self.item.is_some() && menu == self.menu;
            self.menu = menu;
            self.item = if is_open { None } else { Some(0) };
        } else if let Some(item) = MENUS[self.menu].1.iter().position(|label| *label == action.key)
        {
            self.choose(item);
        }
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
    let mut app = App {
        menu: 0,
        item: None,
        hidden_files: false,
        sort: "Sort By Name",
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
            b"" | b"\x03" => break, // Ctrl+C
            key => app.on_key(key),
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
