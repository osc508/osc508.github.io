use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const STYLES: [&str; 3] = ["Bold", "Italic", "Underline"];

struct App {
    on: [bool; 3],
    focus: usize,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let mut buttons = Vec::new();
        let mut col = 0;
        for (style, on) in STYLES.iter().zip(self.on) {
            let cols = style.len() as u16 + 4;
            buttons.push(Element {
                label: Some((*style).into()), // without the asterisks
                pressed: Some(on),            // also when it's false
                actions: vec![ActionName::Click],
                bounds: Some(Bounds { col, row: 1, cols, rows: 1 }),
                ..Element::new(Role::Button, *style)
            });
            col += cols + 1;
        }
        Tree {
            root: Element {
                label: Some("Formatting".into()),
                children: buttons,
                ..Element::new(Role::Group, "formatting")
            },
            focus: STYLES[self.focus].into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[JFormatting\r\n");
        for (i, style) in STYLES.iter().enumerate() {
            let colour = if i == self.focus { "\x1b[7m" } else { "" };
            let mark = if self.on[i] { "*" } else { " " };
            print!("{colour}[{mark}{style}{mark}]\x1b[0m ");
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn toggle(&mut self, i: usize) {
        self.on[i] = !self.on[i];
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("formatting");
    let mut app = App { on: [true, false, false], focus: 0 };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            if let Some(i) = STYLES.iter().position(|style| *style == action.key) {
                app.toggle(i);
            }
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b" " | b"\r" => app.toggle(app.focus),
            b"\t" => app.focus = (app.focus + 1) % STYLES.len(),
            b"\x1b[Z" => app.focus = (app.focus + STYLES.len() - 1) % STYLES.len(), // Shift+Tab
            b"" | b"\x03" => break,                                                 // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
