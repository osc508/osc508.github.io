use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Checked, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const OPTIONS: [&str; 3] = ["Typical", "Minimal", "Custom"];

#[derive(Default)]
struct App {
    checked: usize,
    /// Whether the focus is on the button. Or else it's on the checked option.
    on_button: bool,
    status: String,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let radios = OPTIONS
            .iter()
            .enumerate()
            .map(|(i, option)| Element {
                label: Some((*option).into()), // without the brackets around the *
                checked: Some(if i == self.checked { Checked::True } else { Checked::False }),
                pos: Some(i + 1),
                size: Some(OPTIONS.len()),
                actions: vec![ActionName::Click],
                bounds: Some(Bounds {
                    col: 0,
                    row: i as u16 + 1,
                    cols: option.len() as u16 + 4,
                    rows: 1,
                }),
                ..Element::new(Role::Radio, *option)
            })
            .collect();
        let children = vec![
            Element {
                label: Some("Install type".into()),
                children: radios,
                ..Element::new(Role::RadioGroup, "type")
            },
            Element {
                label: Some("Next".into()),
                actions: vec![ActionName::Click],
                bounds: Some(Bounds { col: 0, row: 5, cols: 8, rows: 1 }),
                ..Element::new(Role::Button, "next")
            },
            Element { value: Some(self.status.clone()), ..Element::new(Role::Status, "status") },
        ];
        Tree {
            root: Element {
                label: Some("Installer".into()),
                children,
                ..Element::new(Role::Group, "root")
            },
            focus: if self.on_button { "next" } else { OPTIONS[self.checked] }.into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[JInstall type\r\n");
        for (i, option) in OPTIONS.iter().enumerate() {
            let style = if i == self.checked && !self.on_button { "\x1b[7m" } else { "" };
            let mark = if i == self.checked { "*" } else { " " };
            print!("{style}({mark}) {option}\x1b[0m\r\n");
        }
        let style = if self.on_button { "\x1b[7m" } else { "" };
        print!("\r\n{style}[ Next ]\x1b[0m\r\n\r\n{}", self.status);
        let row = if self.on_button { 6 } else { self.checked + 2 };
        print!("\x1b[{row};2H"); // the hidden cursor follows the focus
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn check(&mut self, i: usize) {
        self.checked = i;
        self.on_button = false;
        self.status.clear();
    }

    fn next(&mut self) {
        // A real program would go to the next step.
        self.status = format!("Chosen: {}", OPTIONS[self.checked]);
    }

    /// Space does nothing on an option, because the one with the focus is always checked.
    fn press(&mut self, key: &[u8]) {
        match key {
            b"\t" | b"\x1b[Z" => self.on_button = !self.on_button, // Tab and Shift+Tab
            b" " | b"\r" if self.on_button => self.next(),         // Space and Enter
            _ if self.on_button => {}
            // Up and Left
            b"\x1b[A" | b"\x1b[D" => self.check((self.checked + OPTIONS.len() - 1) % OPTIONS.len()),
            // Down and Right
            b"\x1b[B" | b"\x1b[C" => self.check((self.checked + 1) % OPTIONS.len()),
            _ => {}
        }
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("installer");
    let mut app = App::default();
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            match OPTIONS.iter().position(|option| *option == action.key) {
                Some(i) => app.check(i),
                None => app.next(),
            }
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b"" | b"\x03" => break, // Ctrl+C
            key => app.press(key),
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
