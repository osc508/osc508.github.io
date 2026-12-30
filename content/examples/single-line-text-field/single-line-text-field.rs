use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionKind, ActionName, Bounds, Client, Element, Role, Selection, Tree};
use std::io::{self, Read, Write};

const LEFT: usize = 9; // where the field starts
const WIDTH: usize = 40; // of the field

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
                label: Some("Summary".into()),
                value: Some(self.value.clone()),
                selection: (self.focus == "summary").then_some(caret),
                actions: vec![ActionName::Focus],
                bounds: Some(Bounds { col: LEFT as u16, row: 0, cols: WIDTH as u16, rows: 1 }),
                ..Element::new(Role::Textbox, "summary")
            },
            Element {
                label: Some("Commit".into()),
                actions: vec![ActionName::Click],
                bounds: Some(Bounds { col: LEFT as u16, row: 2, cols: 10, rows: 1 }),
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
        draw_at(0, 0, "Summary:");
        draw_at(LEFT, 0, &format!("\x1b[4m{:<WIDTH$}\x1b[0m", self.value));
        let style = if self.focus == "commit" { "\x1b[7m" } else { "" };
        draw_at(LEFT, 2, &format!("{style}[ Commit ]\x1b[0m"));
        draw_at(LEFT, 4, &self.status);
        if self.focus == "summary" {
            draw_at(LEFT + self.caret, 0, "\x1b[?25h"); // shows the cursor
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn move_to(&mut self, key: &'static str) {
        self.focus = key;
        self.caret = self.value.len();
    }

    fn edit(&mut self, text: String, caret: usize) {
        if text.len() < WIDTH {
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
        if self.value.is_empty() {
            self.status = "Enter a summary first".into();
            return;
        }
        // A real program would run Git.
        self.status = format!("Committed: {}", self.value);
        self.value.clear();
        self.caret = 0;
    }

    fn press(&mut self, key: &str) {
        match key {
            // Tab and Shift+Tab
            "\t" | "\x1b[Z" if self.focus == "commit" => self.move_to("summary"),
            "\t" | "\x1b[Z" => self.move_to("commit"),
            // Space and Enter
            " " | "\r" if self.focus == "commit" => self.commit(),
            _ if self.focus == "commit" => {}
            // Left and Right
            "\x1b[D" => self.caret = self.caret.saturating_sub(1),
            "\x1b[C" => self.caret = (self.caret + 1).min(self.value.len()),
            // Enter
            "\r" => self.commit(),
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
    let mut app = App { focus: "summary", value: String::new(), caret: 0, status: String::new() };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            match action.kind {
                ActionKind::Focus => app.move_to("summary"),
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
