use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

struct App {
    commands: u32,
    opened: bool,
    focus: &'static str,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let children = if self.opened {
            // Only the dialog, and not what's behind it.
            vec![Element {
                role: Role::AlertDialog,
                label: Some("Clear history?".into()),
                described_by: vec!["message".into()],
                actions: vec![ActionName::Dismiss],
                bounds: Some(Bounds { col: 2, row: 4, cols: 30, rows: 5 }),
                children: vec![
                    text("message", "You can't undo this.", 4, 5),
                    button("cancel", "Cancel", 4, 7),
                    button("clear", "Clear", 15, 7),
                ],
                ..Element::new("dialog")
            }]
        } else {
            vec![
                text("count", &format!("{} commands", self.commands), 0, 0),
                button("open", "Clear history", 0, 2),
            ]
        };
        Tree {
            root: Element {
                role: Role::Group,
                label: Some("History".into()),
                children,
                ..Element::new("root")
            },
            focus: self.focus.into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J{} commands", self.commands);
        self.draw_button("open", "Clear history", 0, 2);
        if self.opened {
            print!("\x1b[5;3H┌─ Clear history? ───────────┐");
            print!("\x1b[6;3H│ You can't undo this.       │");
            print!("\x1b[7;3H│                            │");
            print!("\x1b[8;3H│                            │");
            print!("\x1b[9;3H└────────────────────────────┘");
            self.draw_button("cancel", "Cancel", 4, 7);
            self.draw_button("clear", "Clear", 15, 7);
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn draw_button(&self, key: &str, label: &str, col: u16, row: u16) {
        let style = if key == self.focus { "\x1b[7m" } else { "" };
        print!("\x1b[{};{}H{style}[ {label} ]\x1b[0m", row + 1, col + 1);
    }

    fn press(&mut self, key: &str) {
        if key == "open" {
            self.opened = true;
            self.focus = "cancel";
        } else {
            if key == "clear" {
                self.commands = 0;
            }
            self.opened = false;
            self.focus = "open"; // back to the button that opened the dialog
        }
    }
}

fn text(key: &str, label: &str, col: u16, row: u16) -> Element {
    Element {
        role: Role::Text,
        label: Some(label.into()),
        bounds: Some(Bounds { col, row, cols: label.len() as u16, rows: 1 }),
        ..Element::new(key)
    }
}

fn button(key: &str, label: &str, col: u16, row: u16) -> Element {
    Element {
        role: Role::Button,
        label: Some(label.into()),
        actions: vec![ActionName::Click],
        bounds: Some(Bounds { col, row, cols: label.len() as u16 + 4, rows: 1 }),
        ..Element::new(key)
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("history");
    let mut app = App { commands: 42, opened: false, focus: "open" };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            match action.name {
                ActionName::Dismiss => app.press("cancel"),
                _ => app.press(&action.key),
            }
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b" " | b"\r" => app.press(app.focus),      // Space and Enter
            b"\x1b" if app.opened => app.press("cancel"), // Escape
            b"\t" | b"\x1b[Z" if app.opened => {
                // Tab and Shift+Tab
                app.focus = if app.focus == "cancel" { "clear" } else { "cancel" };
            }
            b"" | b"\x03" => break, // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
