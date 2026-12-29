use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Client, Element, Role, Selection, Tree};
use std::io::{self, Read, Write};

const FILES: [&str; 8] = [
    "app.ts", "config.ts", "login.css", "login.test.ts", "login.ts",
    "package.json", "README.md", "tsconfig.json",
];

#[derive(Default)]
struct Picker {
    text: String,
    caret: usize,
    is_open: bool,
    /// The option that Enter chooses.
    current: usize,
    /// Whether the user has moved to it with the arrow keys.
    in_list: bool,
}

impl Picker {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let shown = self.options();
        let active = shown.get(self.current).copied();

        let combobox = Element {
            role: Role::Combobox,
            label: Some("File".into()),
            value: Some(self.text.clone()),
            selection: Some(Selection { anchor: self.caret, focus: self.caret }),
            expanded: Some(!shown.is_empty()),
            controls: active.map(|_| "options".into()).into_iter().collect(),
            active_descendant: active.map(Into::into),
            bounds: Some(Bounds { col: 6, row: 0, cols: 20, rows: 1 }),
            ..Element::new("file")
        };
        let status = Element {
            role: Role::Status,
            value: Some(self.status()),
            ..Element::new("status")
        };
        let mut children = vec![combobox, status];
        if !shown.is_empty() {
            let option = |(i, file): (usize, &&str)| Element {
                role: Role::Option,
                label: Some(file.to_string()),
                selected: Some(i == self.current),
                pos: Some(i + 1),
                size: Some(shown.len()),
                actions: vec![ActionName::Click],
                bounds: Some(Bounds { col: 0, row: i as u16 + 2, cols: 27, rows: 1 }),
                ..Element::new(*file)
            };
            children.push(Element {
                role: Role::Listbox,
                label: Some("File".into()),
                children: shown.iter().enumerate().map(option).collect(),
                ..Element::new("options")
            });
        }

        Tree {
            root: Element {
                role: Role::Group,
                label: Some("File finder".into()),
                children,
                ..Element::new("root")
            },
            focus: active.filter(|_| self.in_list).unwrap_or("file").into(),
            ..Tree::default()
        }
    }

    fn options(&self) -> Vec<&'static str> {
        let text = self.text.to_lowercase();
        let matches = |file: &&str| self.is_open && file.to_lowercase().starts_with(&text);
        FILES.into_iter().filter(matches).collect()
    }

    fn status(&self) -> String {
        match self.options().len() {
            _ if !self.is_open => String::new(),
            0 => "No matches".into(),
            1 => "1 match".into(),
            count => format!("{count} matches"),
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        let mut lines = vec![format!("File: {}", self.text), self.status()];
        for (i, file) in self.options().iter().enumerate() {
            lines.push(if i == self.current {
                format!("\x1b[7m> {file}\x1b[0m")
            } else {
                format!("  {file}")
            });
        }
        print!("\x1b[H\x1b[J{}\x1b[1;{}H", lines.join("\r\n"), 7 + self.caret);
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn choose(&mut self, file: &str) {
        self.text = file.into();
        self.caret = file.len();
        self.is_open = false;
        self.in_list = false;
    }

    fn go(&mut self, down: bool) {
        let was_open = !self.options().is_empty();
        self.is_open = true;
        let count = self.options().len();
        if count > 0 {
            self.current = match (was_open, down) {
                (true, true) => (self.current + 1) % count,
                (true, false) => (self.current + count - 1) % count,
                (false, true) => 0,
                (false, false) => count - 1,
            };
            self.in_list = true;
        }
    }

    fn edited(&mut self) {
        self.is_open = !self.text.is_empty();
        self.current = 0;
    }

    fn press(&mut self, key: &str) {
        match key {
            "\x1b[B" => return self.go(true),  // Down
            "\x1b[A" => return self.go(false), // Up
            _ => {}
        }

        self.in_list = false; // every other key goes back to the field
        let active = self.options().get(self.current).copied();
        match key {
            // Enter
            "\r" => {
                if let Some(file) = active {
                    self.choose(file);
                }
            }
            // Escape
            "\x1b" if active.is_some() => self.is_open = false,
            "\x1b" => *self = Self::default(),
            // Left and Right
            "\x1b[D" => self.caret = self.caret.saturating_sub(1),
            "\x1b[C" => self.caret = (self.caret + 1).min(self.text.len()),
            // Backspace
            "\x7f" if self.caret > 0 => {
                self.caret -= 1;
                self.text.remove(self.caret);
                self.edited();
            }
            _ => {
                if let [character @ b' '..=b'~'] = key.as_bytes() {
                    self.text.insert(self.caret, char::from(*character));
                    self.caret += 1;
                    self.edited();
                }
            }
        }
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h"); // the alternate screen
    io::stdout().flush()?;
    let client = Client::start("file");
    let mut picker = Picker::default();
    let mut buffer = [0; 4096];
    loop {
        picker.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            picker.choose(&action.key);
        }
        if is_message {
            continue;
        }
        let input = String::from_utf8_lossy(&buffer[..length]);
        if length == 0 || input.contains('\x03') {
            break; // Ctrl+C
        }
        if input.starts_with('\x1b') {
            picker.press(&input);
        } else {
            for key in input.chars() {
                picker.press(&key.to_string());
            }
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
