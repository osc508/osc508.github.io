use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Checked, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const OPTIONS: [&str; 4] =
    ["Follow redirects", "Verify certificates", "Send cookies", "Use a proxy"];

struct App {
    checked: [bool; 4],
    focus: usize,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let checkboxes = OPTIONS
            .iter()
            .enumerate()
            .map(|(i, option)| Element {
                role: Role::Checkbox,
                label: Some((*option).into()), // without the brackets around the x
                checked: Some(if self.checked[i] { Checked::True } else { Checked::False }),
                actions: vec![ActionName::Click],
                bounds: Some(Bounds {
                    col: 0,
                    row: i as u16 + 1,
                    cols: option.len() as u16 + 4,
                    rows: 1,
                }),
                ..Element::new(*option)
            })
            .collect();
        Tree {
            root: Element {
                role: Role::Group,
                label: Some("Request options".into()),
                children: checkboxes,
                ..Element::new("request")
            },
            focus: OPTIONS[self.focus].into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[JRequest options\r\n");
        for (i, option) in OPTIONS.iter().enumerate() {
            let style = if i == self.focus { "\x1b[7m" } else { "" };
            let mark = if self.checked[i] { "x" } else { " " };
            print!("{style}[{mark}] {option}\x1b[0m\r\n");
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn toggle(&mut self, i: usize) {
        self.checked[i] = !self.checked[i];
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("request");
    let mut app = App { checked: [true, true, false, false], focus: 0 };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            if let Some(i) = OPTIONS.iter().position(|option| *option == action.key) {
                app.toggle(i);
            }
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b" " => app.toggle(app.focus),
            b"\t" => app.focus = (app.focus + 1) % OPTIONS.len(),
            b"\x1b[Z" => app.focus = (app.focus + OPTIONS.len() - 1) % OPTIONS.len(), // Shift+Tab
            b"" | b"\x03" => break,                                                   // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
