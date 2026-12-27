use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Client, Element, Role, Selection, Tree};
use std::io::{self, Read, Write};

const NOTE: &str = "Boil the potatoes in the stock.
Fry the leeks in butter.
Add the leeks to the stock.
Serve with bread.";
const NOTE_WIDTH: usize = 56;
const NOTE_ROWS: usize = 5;
const FIELD_WIDTH: usize = 30;
const BUTTONS: [(&str, &str, u16); 3] = [
    ("next", "Find Next", 13),
    ("replace", "Replace", 27),
    ("close", "Close", 39),
];
/// While the dialog is open.
const TAB_ORDER: [&str; 6] = ["find", "replacement", "next", "replace", "close", "note"];

/// The note, or a field in the dialog.
struct Field {
    key: &'static str,
    label: &'static str,
    value: String,
    anchor: usize,
    caret: usize,
}

impl Field {
    fn new(key: &'static str, label: &'static str, value: &str) -> Field {
        Field { key, label, value: value.into(), anchor: 0, caret: 0 }
    }

    /// Where the selection starts and ends.
    fn selected(&self) -> (usize, usize) {
        (self.anchor.min(self.caret), self.anchor.max(self.caret))
    }

    fn move_caret(&mut self, caret: usize) {
        self.anchor = caret;
        self.caret = caret;
    }

    fn replace_selection(&mut self, text: &str) {
        let (start, end) = self.selected();
        self.value.replace_range(start..end, text);
        self.move_caret(start + text.len());
    }

    /// The row and column of a place in the text.
    fn position(&self, offset: usize) -> (usize, usize) {
        let before = &self.value[..offset];
        let line = before.rfind('\n').map_or(0, |i| i + 1);
        (before.matches('\n').count(), offset - line)
    }

    /// Handles a key.
    fn edit(&mut self, key: &str) {
        let is_note = self.key == "note";
        let (row, col) = self.position(self.caret);
        let lines: Vec<&str> = self.value.split('\n').collect();
        match key {
            // Left and Right
            "\x1b[D" => self.move_caret(self.caret.saturating_sub(1)),
            "\x1b[C" => self.move_caret((self.caret + 1).min(self.value.len())),
            // Up and Down
            "\x1b[A" | "\x1b[B" if is_note => {
                let row = if key == "\x1b[B" { row + 1 } else { row.wrapping_sub(1) };
                if let Some(line) = lines.get(row) {
                    let before: usize = lines[..row].iter().map(|line| line.len() + 1).sum();
                    self.move_caret(before + col.min(line.len()));
                }
            }
            // Backspace
            "\x7f" => {
                if self.anchor == self.caret {
                    self.anchor = self.caret.saturating_sub(1);
                }
                self.replace_selection("");
            }
            // Enter
            "\r" if lines.len() < NOTE_ROWS => self.replace_selection("\n"),
            _ => {
                let width = if is_note { NOTE_WIDTH } else { FIELD_WIDTH };
                if matches!(key.as_bytes(), [b' '..=b'~']) && lines[row].len() < width - 1 {
                    self.replace_selection(key);
                }
            }
        }
    }
}

struct App {
    opened: bool,
    focus: &'static str,
    note: Field,
    fields: [Field; 2],
    status: String,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let bounds = Bounds { col: 0, row: 0, cols: NOTE_WIDTH as u16, rows: NOTE_ROWS as u16 };
        // The note is always here, also while the dialog is open.
        let mut children = vec![Element {
            multiline: true,
            selection: Some(Selection { anchor: self.note.anchor, focus: self.note.caret }),
            ..textbox(&self.note, bounds)
        }];
        if self.opened {
            let mut dialog = Element {
                role: Role::Dialog,
                label: Some("Find and Replace".into()),
                actions: vec![ActionName::Dismiss],
                bounds: Some(Bounds { col: 0, row: 6, cols: 56, rows: 6 }),
                ..Element::new("dialog")
            };
            for (field, row) in self.fields.iter().zip(7..) {
                let bounds = Bounds { col: 16, row, cols: FIELD_WIDTH as u16, rows: 1 };
                let selection = Selection { anchor: field.anchor, focus: field.caret };
                dialog.children.push(Element {
                    selection: (field.key == self.focus).then_some(selection),
                    ..textbox(field, bounds)
                });
            }
            dialog.children.push(Element {
                role: Role::Status,
                value: Some(self.status.clone()),
                ..Element::new("status")
            });
            for (key, label, col) in BUTTONS {
                dialog.children.push(Element {
                    role: Role::Button,
                    label: Some(label.into()),
                    actions: vec![ActionName::Click],
                    bounds: Some(Bounds { col, row: 10, cols: label.len() as u16 + 4, rows: 1 }),
                    ..Element::new(key)
                });
            }
            children.push(dialog);
        }
        Tree {
            root: Element {
                role: Role::Group,
                label: Some("Notes".into()),
                children,
                ..Element::new("root")
            },
            focus: self.focus.into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        let (start, end) = self.note.selected();
        let note = &self.note.value;
        let note = format!("{}\x1b[7m{}\x1b[0m{}", &note[..start], &note[start..end], &note[end..]);
        print!("\x1b[?25l\x1b[H\x1b[J{}", note.replace('\n', "\r\n"));
        if self.opened {
            draw_at(0, 6, &format!("┌─ Find and Replace {}┐", "─".repeat(35)));
            for row in 7..11 {
                draw_at(0, row, &format!("│{}│", " ".repeat(54)));
            }
            draw_at(0, 11, &format!("└{}┘", "─".repeat(54)));
            for (field, row) in self.fields.iter().zip(7..) {
                let label = format!("{}:", field.label);
                let value = &field.value;
                let text = format!("{label:>13} \x1b[4m{value:<FIELD_WIDTH$}\x1b[0m");
                draw_at(2, row, &text);
            }
            draw_at(2, 9, &self.status);
            for (key, label, col) in BUTTONS {
                let style = if key == self.focus { "\x1b[7m" } else { "" };
                draw_at(col, 10, &format!("{style}[ {label} ]\x1b[0m"));
            }
        } else {
            draw_at(0, 6, "Ctrl+F: Find and Replace");
        }
        let cursor = if self.focus == "note" {
            Some(self.note.position(self.note.caret))
        } else {
            let field = self.fields.iter().position(|field| field.key == self.focus);
            field.map(|i| (7 + i, 16 + self.fields[i].caret))
        };
        if let Some((row, col)) = cursor {
            draw_at(col as u16, row as u16, "\x1b[?25h"); // shows the cursor
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn move_to(&mut self, key: &str) {
        let found = TAB_ORDER.into_iter().find(|other| *other == key);
        self.focus = found.unwrap_or("note");
    }

    fn click(&mut self, key: &str) {
        match key {
            "next" => self.status = self.find_next(),
            "replace" => {
                let (start, end) = self.note.selected();
                let [find, replacement] = &self.fields;
                if start < end && self.note.value[start..end] == find.value {
                    self.note.replace_selection(&replacement.value);
                    self.status = format!("Replaced. {}", self.find_next());
                } else {
                    self.status = self.find_next();
                }
            }
            "close" => {
                self.opened = false;
                self.move_to("note");
            }
            _ => {}
        }
    }

    /// Selects the next match in the note, and returns what to say about it.
    fn find_next(&mut self) -> String {
        let text = &self.fields[0].value;
        let note = &self.note.value;
        let (_, from) = self.note.selected();
        let next = note[from..].find(text).map(|i| from + i);
        let found = next.or_else(|| note.find(text)); // from the top again
        let Some(start) = found.filter(|_| !text.is_empty()) else {
            return "No matches".into();
        };
        let (row, _) = self.note.position(start);
        let line = note.split('\n').nth(row).unwrap_or_default();
        let message = format!("Line {}: {line}", row + 1);
        self.note.anchor = start;
        self.note.caret = start + text.len();
        message
    }

    fn press(&mut self, key: &str) {
        match key {
            // Ctrl+F
            "\x06" => {
                self.opened = true;
                self.status.clear();
                self.move_to("find");
            }
            // Tab and Shift+Tab
            "\t" | "\x1b[Z" if self.opened => {
                let step = if key == "\t" { 1 } else { TAB_ORDER.len() - 1 };
                let i = TAB_ORDER.iter().position(|other| *other == self.focus).unwrap_or(0);
                self.move_to(TAB_ORDER[(i + step) % TAB_ORDER.len()]);
            }
            _ if self.focus == "note" => self.note.edit(key),
            // Escape
            "\x1b" => self.click("close"),
            _ => {
                let field = self.fields.iter_mut().find(|field| field.key == self.focus);
                match (field, key) {
                    (Some(_), "\r") => self.click("next"), // Enter
                    (Some(field), _) => field.edit(key),
                    (None, " " | "\r") => self.click(self.focus), // Space and Enter
                    _ => {}
                }
            }
        }
    }
}

fn textbox(field: &Field, bounds: Bounds) -> Element {
    Element {
        role: Role::Textbox,
        label: Some(field.label.into()),
        value: Some(field.value.clone()),
        actions: vec![ActionName::Focus],
        bounds: Some(bounds),
        ..Element::new(field.key)
    }
}

fn draw_at(col: u16, row: u16, text: &str) {
    print!("\x1b[{};{}H{text}", row + 1, col + 1);
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h"); // the alternate screen
    io::stdout().flush()?;
    let client = Client::start("notes");
    let mut app = App {
        opened: false,
        focus: "note",
        note: Field::new("note", "Note", NOTE),
        fields: [Field::new("find", "Find", ""), Field::new("replacement", "Replace with", "")],
        status: String::new(),
    };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            match action.name {
                ActionName::Dismiss => app.click("close"),
                ActionName::Focus => app.move_to(&action.key),
                _ => app.click(&action.key),
            }
        }
        if is_message {
            continue;
        }
        let input = String::from_utf8_lossy(&buffer[..length]);
        if length == 0 || input.contains('\x03') {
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
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
