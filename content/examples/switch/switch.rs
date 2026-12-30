use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Checked, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const SETTINGS: [&str; 3] = ["Line numbers", "Word wrap", "Autosave"];
const WIDTH: u16 = 23;

struct App {
    on: [bool; 3],
    focus: usize,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let switches = SETTINGS
            .iter()
            .enumerate()
            .map(|(i, setting)| Element {
                label: Some((*setting).into()), // without "On" or "Off"
                checked: Some(if self.on[i] { Checked::True } else { Checked::False }),
                actions: vec![ActionName::Click],
                bounds: Some(Bounds {
                    col: 0,
                    row: i as u16 + 1,
                    cols: WIDTH,
                    rows: 1,
                }),
                ..Element::new(Role::Switch, *setting)
            })
            .collect();
        Tree {
            root: Element {
                label: Some("Settings".into()),
                children: switches,
                ..Element::new(Role::Group, "settings")
            },
            focus: SETTINGS[self.focus].into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[JSettings\r\n");
        for (i, setting) in SETTINGS.iter().enumerate() {
            let style = if i == self.focus { "\x1b[7m" } else { "" };
            let state = if self.on[i] { "(  O) On " } else { "(O  ) Off" };
            print!("{style}{setting:14}{state}\x1b[0m\r\n");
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
    let client = Client::start("settings");
    let mut app = App { on: [true, false, false], focus: 0 };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            if let Some(i) = SETTINGS.iter().position(|setting| *setting == action.key) {
                app.toggle(i);
            }
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b" " | b"\r" => app.toggle(app.focus),
            b"\t" => app.focus = (app.focus + 1) % SETTINGS.len(),
            b"\x1b[Z" => app.focus = (app.focus + SETTINGS.len() - 1) % SETTINGS.len(), // Shift+Tab
            b"" | b"\x03" => break,                                                   // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
