use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Checked, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const FILES: [&str; 5] =
    ["README.md", "package.json", "src/app.ts", "src/login.ts", "src/theme.ts"];

struct App {
    checked: [bool; 5],
    current: usize,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let options = FILES
            .iter()
            .enumerate()
            .map(|(i, file)| Element {
                role: Role::Option,
                label: Some((*file).into()), // without the brackets around the x
                // The option that the user is on.
                selected: Some(i == self.current),
                // Whether its box is ticked.
                checked: Some(if self.checked[i] { Checked::True } else { Checked::False }),
                pos: Some(i + 1),
                size: Some(FILES.len()),
                actions: vec![ActionName::Click],
                bounds: Some(Bounds {
                    col: 0,
                    row: i as u16 + 1,
                    cols: file.len() as u16 + 6,
                    rows: 1,
                }),
                ..Element::new(*file)
            })
            .collect();
        Tree {
            root: Element {
                role: Role::Listbox,
                label: Some("Files to commit".into()),
                children: options,
                ..Element::new("files")
            },
            focus: FILES[self.current].into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[JFiles to commit\r\n");
        for (i, file) in FILES.iter().enumerate() {
            let marker = if i == self.current { ">" } else { " " };
            let mark = if self.checked[i] { "x" } else { " " };
            print!("{marker} [{mark}] {file}\r\n");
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
    let client = Client::start("files");
    let mut app = App { checked: [false, true, false, false, false], current: 0 };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            if let Some(i) = FILES.iter().position(|file| *file == action.key) {
                app.toggle(i);
            }
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b" " => app.toggle(app.current),
            b"\x1b[A" => app.current = app.current.saturating_sub(1), // Up
            b"\x1b[B" => app.current = (app.current + 1).min(FILES.len() - 1), // Down
            b"" | b"\x03" => break,                                   // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
