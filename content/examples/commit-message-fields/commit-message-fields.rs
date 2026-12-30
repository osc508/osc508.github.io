use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionKind, ActionName, Bounds, Client, Element, Role, Selection, Tree};
use std::io::{self, Read, Write};

struct Field {
    key: &'static str,
    label: &'static str,
    row: usize,
    rows: usize,
}

const FIELDS: [Field; 2] = [
    Field { key: "summary", label: "Summary", row: 0, rows: 1 },
    Field { key: "description", label: "Description", row: 2, rows: 4 },
];
const SUMMARY: usize = 0;
const DESCRIPTION: usize = 1;
const COMMIT: usize = 2;
const LEFT: usize = 13; // where the fields start
const WIDTH: usize = 40; // of a field

#[derive(Default)]
struct App {
    /// One of the fields, or the button.
    focus: usize,
    values: [String; 2],
    /// Where the caret is in the field that has the focus.
    caret: usize,
    status: String,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let mut children: Vec<Element> = (0..FIELDS.len()).map(|i| self.field(i)).collect();
        children.push(Element {
            label: Some("Commit".into()),
            actions: vec![ActionName::Click],
            bounds: Some(Bounds { col: LEFT as u16, row: 7, cols: 10, rows: 1 }),
            ..Element::new(Role::Button, "commit")
        });
        children.push(Element {
            value: Some(self.status.clone()),
            ..Element::new(Role::Status, "status")
        });
        Tree {
            root: Element {
                label: Some("New commit".into()),
                children,
                ..Element::new(Role::Group, "root")
            },
            focus: FIELDS.get(self.focus).map_or("commit", |field| field.key).into(),
            ..Tree::default()
        }
    }

    fn field(&self, i: usize) -> Element {
        let Field { key, label, row, rows } = FIELDS[i];
        let caret = Selection { anchor: self.caret, focus: self.caret };
        let bounds = Bounds {
            col: LEFT as u16,
            row: row as u16,
            cols: WIDTH as u16,
            rows: rows as u16,
        };
        Element {
            label: Some(label.into()),
            multiline: i == DESCRIPTION,
            placeholder: (i == DESCRIPTION).then(|| "Optional".into()),
            value: Some(self.values[i].clone()),
            selection: (i == self.focus).then_some(caret),
            actions: vec![ActionName::Focus],
            bounds: Some(bounds),
            ..Element::new(Role::Textbox, key)
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[?25l\x1b[H\x1b[J");
        for (i, field) in FIELDS.iter().enumerate() {
            draw_at(0, field.row, &format!("{}:", field.label));
            let mut lines = self.values[i].split('\n');
            for row in field.row..field.row + field.rows {
                let line = lines.next().unwrap_or("");
                draw_at(LEFT, row, &format!("\x1b[4m{line:<WIDTH$}\x1b[0m"));
            }
        }
        if self.values[DESCRIPTION].is_empty() {
            draw_at(LEFT, FIELDS[DESCRIPTION].row, "\x1b[2;4mOptional\x1b[0m");
        }
        let style = if self.focus == COMMIT { "\x1b[7m" } else { "" };
        draw_at(LEFT, 7, &format!("{style}[ Commit ]\x1b[0m"));
        draw_at(LEFT, 9, &self.status);
        if let Some(field) = FIELDS.get(self.focus) {
            let (line, col) = self.position();
            draw_at(LEFT + col, field.row + line, "\x1b[?25h"); // shows the cursor
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    /// The line that the caret is on, and how far along it.
    fn position(&self) -> (usize, usize) {
        let before = &self.values[self.focus][..self.caret];
        let start = before.rfind('\n').map_or(0, |i| i + 1);
        (before.matches('\n').count(), self.caret - start)
    }

    fn move_to(&mut self, i: usize) {
        self.focus = i;
        self.caret = self.values.get(i).map_or(0, String::len);
    }

    fn move_line(&mut self, step: isize) {
        let (line, col) = self.position();
        let lines: Vec<&str> = self.values[self.focus].split('\n').collect();
        let Some(line) = line.checked_add_signed(step) else { return };
        if let Some(next) = lines.get(line) {
            let start: usize = lines[..line].iter().map(|other| other.len() + 1).sum();
            self.caret = start + col.min(next.len());
        }
    }

    fn edit(&mut self, text: String, caret: usize) {
        let mut lines = text.split('\n');
        if text.split('\n').count() <= FIELDS[self.focus].rows
            && lines.all(|line| line.len() < WIDTH)
        {
            self.values[self.focus] = text;
            self.caret = caret;
            self.status.clear();
        }
    }

    fn insert(&mut self, character: char) {
        let mut text = self.values[self.focus].clone();
        text.insert(self.caret, character);
        self.edit(text, self.caret + 1);
    }

    fn commit(&mut self) {
        if self.values[SUMMARY].is_empty() {
            self.status = "Enter a summary first".into();
            return;
        }
        // A real program would run Git.
        self.status = format!("Committed: {}", self.values[SUMMARY]);
        self.values = Default::default();
        self.caret = 0;
    }

    fn press(&mut self, key: &str) {
        match key {
            // Tab and Shift+Tab
            "\t" => self.move_to((self.focus + 1) % 3),
            "\x1b[Z" => self.move_to((self.focus + 2) % 3),
            // Space and Enter
            " " | "\r" if self.focus == COMMIT => self.commit(),
            _ if self.focus == COMMIT => {}
            // Left and Right
            "\x1b[D" => self.caret = self.caret.saturating_sub(1),
            "\x1b[C" => self.caret = (self.caret + 1).min(self.values[self.focus].len()),
            // Up and Down
            "\x1b[A" => self.move_line(-1),
            "\x1b[B" => self.move_line(1),
            // Enter
            "\r" if self.focus == SUMMARY => self.commit(),
            "\r" => self.insert('\n'),
            // Backspace
            "\x7f" if self.caret > 0 => {
                let mut text = self.values[self.focus].clone();
                text.remove(self.caret - 1);
                self.edit(text, self.caret - 1);
            }
            _ => {
                if let [character @ b' '..=b'~'] = key.as_bytes() {
                    self.insert(char::from(*character));
                }
            }
        }
    }
}

fn draw_at(col: usize, row: usize, text: &str) {
    print!("\x1b[{};{}H{text}", row + 1, col + 1);
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h"); // the alternate screen
    io::stdout().flush()?;
    let client = Client::start("commit");
    let mut app = App::default();
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            match (action.kind, FIELDS.iter().position(|field| field.key == action.key)) {
                (ActionKind::Focus, Some(i)) => app.move_to(i),
                _ => app.commit(),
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
