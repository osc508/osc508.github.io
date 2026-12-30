use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::thread;
use std::time::Duration;

const WIDTH: usize = 40; // of the bar on the screen
const SIZE: usize = 5; // of the part that moves
const GAP: Duration = Duration::from_millis(250); // between two frames

#[derive(Default)]
struct App {
    status: &'static str,
    frames: usize, // since the install started
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let row = |row| Some(Bounds { col: 0, row, cols: WIDTH as u16, rows: 1 });
        let mut children = vec![
            Element {
                label: Some("Update".into()),
                actions: vec![ActionName::Click],
                bounds: Some(Bounds { col: 0, row: 0, cols: 10, rows: 1 }),
                ..Element::new(Role::Button, "update")
            },
            // Says what's happening, but not how far along it is.
            Element {
                value: Some(self.status.into()),
                bounds: row(2),
                ..Element::new(Role::Status, "status")
            },
        ];
        if self.status == "Installing" {
            // Without a number, because nobody knows how long it takes.
            children.push(Element {
                label: Some("Install".into()),
                bounds: row(3),
                ..Element::new(Role::ProgressBar, "install")
            });
        }
        Tree {
            root: Element {
                label: Some("Updater".into()),
                children,
                ..Element::new(Role::Group, "root")
            },
            focus: "update".into(),
            ..Tree::default()
        }
    }

    /// The bar on the screen.
    fn bar(&self) -> String {
        if self.status != "Installing" {
            return String::new();
        }
        let start = self.frames % (WIDTH - SIZE + 1);
        let after = WIDTH - SIZE - start;
        format!("{}{}{}", "-".repeat(start), "#".repeat(SIZE), "-".repeat(after))
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J\x1b[7m[ Update ]\x1b[0m\r\n\r\n{}\r\n{}", self.status, self.bar());
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn update(&mut self) {
        if self.status != "Installing" {
            *self = App { status: "Installing", frames: 0 };
        }
    }

    /// Runs several times a second while there's something to wait for.
    fn tick(&mut self) {
        self.frames += 1;
        if self.frames == 20 {
            self.status = "Update installed";
        }
    }
}

/// Reads the keyboard in the background, so that the program can also wait for
/// something else. It ends with Ctrl+C, and then the client reads what's left.
fn read_input() -> Receiver<Vec<u8>> {
    let (sender, receiver) = mpsc::channel();
    thread::spawn(move || {
        let mut buffer = [0; 4096];
        while let Ok(length) = io::stdin().read(&mut buffer) {
            let input = buffer[..length].to_vec();
            let is_last = matches!(input[..], [] | [3]);
            if sender.send(input).is_err() || is_last {
                break;
            }
        }
    });
    receiver
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("updater");
    let mut app = App::default();
    let receiver = read_input();
    loop {
        app.draw(&client)?;
        let wait = if app.status == "Installing" { GAP } else { Duration::MAX };
        let input = match receiver.recv_timeout(wait) {
            Ok(input) => input,
            Err(RecvTimeoutError::Timeout) => {
                app.tick();
                continue;
            }
            Err(RecvTimeoutError::Disconnected) => break,
        };
        let is_message = client.feed(&input);
        for _ in client.drain_actions() {
            app.update();
        }
        if is_message {
            continue;
        }
        match &input[..] {
            b" " | b"\r" => app.update(), // Space and Enter
            b"" | b"\x03" => break,       // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
