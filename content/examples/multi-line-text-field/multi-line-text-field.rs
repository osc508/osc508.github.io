use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionKind, ActionName, Bounds, Client, Element, Role, Selection, Tree};
use std::io::{self, Read, Write};

const LEFT: usize = 13; // where the field starts
const WIDTH: usize = 40; // of the field
const HEIGHT: usize = 4;

struct App {
    /// The field or the button.
    focus: &'static str,
    value: String,
    /// Where the caret is in the field.
    caret: usize,
    status: String,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let caret = Selection { anchor: self.caret, focus: self.caret };
        let children = vec![
            Element {
                label: Some("Description".into()),
                multiline: true,
                placeholder: Some("Optional".into()),
                value: Some(self.value.clone()),
                selection: (self.focus == "description").then_some(caret),
                actions: vec![ActionName::Focus],
                bounds: Some(Bounds {
                    col: LEFT as u16,
                    row: 0,
                    cols: WIDTH as u16,
                    rows: HEIGHT as u16,
                }),
                ..Element::new(Role::Textbox, "description")
            },
            Element {
                label: Some("Commit".into()),
                actions: vec![ActionName::Click],
                bounds: Some(Bounds { col: LEFT as u16, row: 5, cols: 10, rows: 1 }),
                ..Element::new(Role::Button, "commit")
            },
            Element { value: Some(self.status.clone()), ..Element::new(Role::Status, "status") },
        ];
        Tree {
            root: Element {
                label: Some("New commit".into()),
                children,
                ..Element::new(Role::Group, "root")
            },
            focus: self.focus.into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[?25l\x1b[H\x1b[J");
        draw_at(0, 0, "Description:");
        let mut lines = self.value.split('\n');
        for row in 0..HEIGHT {
            let line = lines.next().unwrap_or("");
            draw_at(LEFT, row, &format!("\x1b[4m{line:<WIDTH$}\x1b[0m"));
        }
        if self.value.is_empty() {
            draw_at(LEFT, 0, "\x1b[2;4mOptional\x1b[0m");
        }
        let style = if self.focus == "commit" { "\x1b[7m" } else { "" };
        draw_at(LEFT, 5, &format!("{style}[ Commit ]\x1b[0m"));
        draw_at(LEFT, 7, &self.status);
        if self.focus == "description" {
            let (line, col) = self.position();
            draw_at(LEFT + col, line, "\x1b[?25h"); // shows the cursor
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    /// The line that the caret is on, and how far along it.
    fn position(&self) -> (usize, usize) {
        let before = &self.value[..self.caret];
        let start = before.rfind('\n').map_or(0, |i| i + 1);
        (before.matches('\n').count(), self.caret - start)
    }

    fn move_to(&mut self, key: &'static str) {
        self.focus = key;
        self.caret = self.value.len();
    }

    fn move_line(&mut self, step: isize) {
        let (line, col) = self.position();
        let lines: Vec<&str> = self.value.split('\n').collect();
        let Some(line) = line.checked_add_signed(step) else { return };
        if let Some(next) = lines.get(line) {
            let start: usize = lines[..line].iter().map(|other| other.len() + 1).sum();
            self.caret = start + col.min(next.len());
        }
    }

    fn edit(&mut self, text: String, caret: usize) {
        let mut lines = text.split('\n');
        if text.split('\n').count() <= HEIGHT && lines.all(|line| line.len() < WIDTH) {
            self.value = text;
            self.caret = caret;
            self.status.clear();
        }
    }

    fn insert(&mut self, character: char) {
        let mut text = self.value.clone();
        text.insert(self.caret, character);
        self.edit(text, self.caret + 1);
    }

    fn commit(&mut self) {
        // A real program would run Git.
        let with = if self.value.is_empty() { "without" } else { "with" };
        self.status = format!("Committed {with} a description");
        self.value.clear();
        self.caret = 0;
    }

    fn press(&mut self, key: &str) {
        match key {
            // Tab and Shift+Tab
            "\t" | "\x1b[Z" if self.focus == "commit" => self.move_to("description"),
            "\t" | "\x1b[Z" => self.move_to("commit"),
            // Space and Enter
            " " | "\r" if self.focus == "commit" => self.commit(),
            _ if self.focus == "commit" => {}
            // Left and Right
            "\x1b[D" => self.caret = self.caret.saturating_sub(1),
            "\x1b[C" => self.caret = (self.caret + 1).min(self.value.len()),
            // Up and Down
            "\x1b[A" => self.move_line(-1),
            "\x1b[B" => self.move_line(1),
            // Enter
            "\r" => self.insert('\n'),
            // Backspace
            "\x7f" if self.caret > 0 => {
                let mut text = self.value.clone();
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
    let mut app =
        App { focus: "description", value: String::new(), caret: 0, status: String::new() };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            match action.kind {
                ActionKind::Focus => app.move_to("description"),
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
