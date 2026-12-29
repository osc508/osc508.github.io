use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const CONTAINERS: [&str; 2] = ["Website", "Backend"];
const KEYS: [&str; 4] = ["website stop", "website pause", "backend stop", "backend pause"];

#[derive(Default)]
struct App {
    is_halted: [bool; 4], // whether each button's container is stopped, or paused
    focus: usize,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let groups = CONTAINERS
            .iter()
            .enumerate()
            .map(|(i, container)| Element {
                role: Role::Group,
                label: Some((*container).into()), // the panel's title, without its border
                bounds: Some(Bounds { col: 0, row: i as u16 * 3, cols: 27, rows: 3 }),
                children: vec![self.button(i * 2), self.button(i * 2 + 1)],
                ..Element::new(*container)
            })
            .collect();
        Tree {
            root: Element {
                role: Role::Group,
                label: Some("Containers".into()),
                children: groups,
                ..Element::new("root")
            },
            focus: KEYS[self.focus].into(),
            ..Tree::default()
        }
    }

    fn button(&self, i: usize) -> Element {
        let text = self.text(i);
        Element {
            role: Role::Button,
            // Not every screen reader says which group the button is in.
            label: Some(format!("{text} {}", CONTAINERS[i / 2].to_lowercase())),
            actions: vec![ActionName::Click],
            bounds: Some(Bounds {
                col: i as u16 % 2 * 12 + 2,
                row: i as u16 / 2 * 3 + 1,
                cols: text.len() as u16 + 4,
                rows: 1,
            }),
            ..Element::new(KEYS[i])
        }
    }

    /// What's on the button.
    fn text(&self, i: usize) -> &'static str {
        match (i % 2, self.is_halted[i]) {
            (0, false) => "Stop",
            (0, true) => "Start",
            (_, false) => "Pause",
            (_, true) => "Resume",
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J");
        for container in CONTAINERS {
            print!("┌─ {container} ───────────────┐\r\n");
            print!("│                         │\r\n");
            print!("└─────────────────────────┘\r\n");
        }
        for i in 0..4 {
            let style = if i == self.focus { "\x1b[7m" } else { "" };
            let (row, col) = (i / 2 * 3 + 2, i % 2 * 12 + 3);
            print!("\x1b[{row};{col}H{style}[ {} ]\x1b[0m", self.text(i));
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn press(&mut self, i: usize) {
        self.is_halted[i] = !self.is_halted[i];
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("containers");
    let mut app = App::default();
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            if let Some(i) = KEYS.iter().position(|key| *key == action.key) {
                app.press(i);
            }
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b" " | b"\r" => app.press(app.focus), // Space and Enter
            b"\t" => app.focus = (app.focus + 1) % 4,
            b"\x1b[Z" => app.focus = (app.focus + 3) % 4, // Shift+Tab
            b"" | b"\x03" => break,                       // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
