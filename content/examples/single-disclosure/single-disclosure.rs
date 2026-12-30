use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionKind, ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const OUTPUT: [&str; 2] = ["24 tests passed", "1 test failed: login redirect"];

struct App {
    open: bool,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let toggle = if self.open { ActionName::Collapse } else { ActionName::Expand };
        let mut children = vec![Element {
            label: Some("Ran npm test".into()), // without the arrow in front of it
            expanded: Some(self.open),
            controls: if self.open { vec!["output".into()] } else { vec![] },
            actions: vec![ActionName::Click, toggle],
            bounds: Some(Bounds { col: 0, row: 0, cols: 14, rows: 1 }),
            ..Element::new(Role::Button, "call")
        }];
        if self.open {
            let describe_line = |(row, line): (u16, &&str)| Element {
                label: Some((*line).into()),
                bounds: Some(Bounds { col: 2, row, cols: line.len() as u16, rows: 1 }),
                ..Element::new(Role::Text, *line)
            };
            children.push(Element {
                label: Some("Output".into()),
                children: (1..).zip(&OUTPUT).map(describe_line).collect(),
                ..Element::new(Role::Group, "output")
            });
        }
        Tree {
            root: Element {
                label: Some("Coding agent".into()),
                children,
                ..Element::new(Role::Group, "root")
            },
            focus: "call".into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        let arrow = if self.open { "▾" } else { "▸" };
        print!("\x1b[H\x1b[J\x1b[7m{arrow} Ran npm test\x1b[0m\r\n");
        if self.open {
            for line in OUTPUT {
                print!("  {line}\r\n");
            }
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn toggle(&mut self) {
        self.open = !self.open;
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("agent");
    let mut app = App { open: false };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            match action.kind {
                ActionKind::Expand => app.open = true,
                ActionKind::Collapse => app.open = false,
                _ => app.toggle(),
            }
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b" " | b"\r" => app.toggle(), // Space and Enter
            b"" | b"\x03" => break,       // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
