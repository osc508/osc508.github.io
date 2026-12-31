use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{Action, ActionKind, ActionName, Bounds, Client, Element, Role, Selection, Tree};
use std::io::{self, Read, Write};

const NOTES: [&str; 8] = [
    "Book list",
    "Bread recipe",
    "Budget for May",
    "Garden plan",
    "Holiday packing list",
    "Meeting with Sam",
    "Packing for Oslo",
    "Piano practice",
];
const LEFT: u16 = 8; // where the field starts
const WIDTH: u16 = 24; // of the field

#[derive(Default)]
struct App {
    text: String,
    /// In the field.
    caret: usize,
    /// Whether the focus is in the list instead of the field.
    in_list: bool,
    /// The note that the focus is on there.
    current: usize,
    opened: Option<&'static str>,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let shown = self.matches();
        let caret = Selection { anchor: self.caret, focus: self.caret };
        let field = Element {
            label: Some("Search".into()),
            value: Some(self.text.clone()),
            selection: (!self.in_list).then_some(caret),
            controls: if shown.is_empty() { vec![] } else { vec!["notes".into()] },
            actions: vec![ActionName::Focus],
            bounds: Some(Bounds { col: LEFT, row: 0, cols: WIDTH, rows: 1 }),
            ..Element::new(Role::Searchbox, "search")
        };
        let status = Element { value: Some(self.status()), ..Element::new(Role::Status, "status") };
        let mut children = vec![field, status];
        if !shown.is_empty() {
            let option = |(i, note): (usize, &&str)| Element {
                label: Some((*note).into()),
                selected: Some(self.in_list && i == self.current),
                pos: Some(i + 1),
                size: Some(shown.len()),
                actions: vec![ActionName::Click],
                bounds: Some(Bounds { col: 0, row: i as u16 + 3, cols: LEFT + WIDTH, rows: 1 }),
                ..Element::new(Role::Option, *note)
            };
            children.push(Element {
                label: Some("Notes".into()),
                children: shown.iter().enumerate().map(option).collect(),
                ..Element::new(Role::Listbox, "notes")
            });
        }
        Tree {
            root: Element {
                label: Some("Notebook".into()),
                children,
                ..Element::new(Role::Group, "root")
            },
            focus: if self.in_list { shown[self.current] } else { "search" }.into(),
            ..Tree::default()
        }
    }

    /// The notes that have the text in their name.
    fn matches(&self) -> Vec<&'static str> {
        let text = self.text.to_lowercase();
        NOTES.into_iter().filter(|note| note.to_lowercase().contains(&text)).collect()
    }

    fn status(&self) -> String {
        match (self.opened, self.matches().len()) {
            (Some(note), _) => format!("Opened {note}"),
            (None, 0) => "No notes".into(),
            (None, 1) => "1 note".into(),
            (None, count) => format!("{count} notes"),
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        let (text, status, width) = (&self.text, self.status(), WIDTH as usize);
        print!("\x1b[H\x1b[JSearch: \x1b[4m{text:width$}\x1b[0m\r\n{status}\r\n");
        for (i, note) in self.matches().iter().enumerate() {
            if self.in_list && i == self.current {
                print!("\r\n\x1b[7m> {note}\x1b[0m");
            } else {
                print!("\r\n  {note}");
            }
        }
        // Leaves the cursor where the focus is.
        if self.in_list {
            print!("\x1b[{};1H", self.current + 4);
        } else {
            print!("\x1b[1;{}H", LEFT as usize + self.caret + 1);
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn edited(&mut self) {
        self.current = 0;
        self.opened = None;
    }

    fn press(&mut self, key: &str) {
        if self.in_list {
            self.press_in_list(key);
        } else {
            self.press_in_field(key);
        }
    }

    fn press_in_list(&mut self, key: &str) {
        let shown = self.matches();
        match key {
            "\x1b[A" => self.current = self.current.saturating_sub(1), // Up
            "\x1b[B" => self.current = (self.current + 1).min(shown.len() - 1), // Down
            "\r" => self.opened = Some(shown[self.current]),           // Enter
            "\t" | "\x1b[Z" | "\x1b" | "/" => self.in_list = false,    // Tab, Shift+Tab, Escape
            _ => {}
        }
    }

    fn press_in_field(&mut self, key: &str) {
        match key {
            // Tab, Shift+Tab and Down
            "\t" | "\x1b[Z" | "\x1b[B" => self.in_list = !self.matches().is_empty(),
            "\x1b" => *self = Self::default(), // Escape
            "\x1b[D" => self.caret = self.caret.saturating_sub(1), // Left
            "\x1b[C" => self.caret = (self.caret + 1).min(self.text.len()), // Right
            // Backspace
            "\x7f" if self.caret > 0 => {
                self.caret -= 1;
                self.text.remove(self.caret);
                self.edited();
            }
            _ if matches!(key.as_bytes(), [b' '..=b'~']) && self.text.len() + 1 < WIDTH.into() => {
                self.text.insert_str(self.caret, key);
                self.caret += 1;
                self.edited();
            }
            _ => {}
        }
    }

    fn act(&mut self, action: &Action) {
        self.in_list = action.kind == ActionKind::Click;
        if let Some(i) = self.matches().iter().position(|note| *note == action.key) {
            self.current = i;
            self.opened = Some(self.matches()[i]);
        }
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h"); // the alternate screen
    io::stdout().flush()?;
    let client = Client::start("notebook");
    let mut app = App::default();
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            app.act(&action);
        }
        if is_message {
            continue;
        }
        let input = String::from_utf8_lossy(&buffer[..length]);
        if input.is_empty() || input.contains('\x03') {
            break; // Ctrl+C
        }
        if input.starts_with('\x1b') {
            app.press(&input);
        } else {
            for key in input.chars() {
                app.press(&key.to_string());
            }
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
