use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Client, Element, Priority, Role, Tree};
use std::io::{self, Read, Write};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::thread;
use std::time::Duration;

const STEPS: [&str; 4] =
    ["Built in 12 seconds", "All 48 tests passed", "Uploaded 3 files", "Deploy finished"];
const GAP: Duration = Duration::from_secs(3); // between two steps

#[derive(Default)]
struct App {
    log: Vec<&'static str>,
    is_deploying: bool,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let button = Element {
            role: Role::Button,
            label: Some("Deploy".into()),
            actions: vec![ActionName::Click],
            bounds: Some(Bounds { col: 0, row: 0, cols: 10, rows: 1 }),
            ..Element::new("deploy")
        };
        let lines = self.log.iter().enumerate().map(|(i, line)| Element {
            role: Role::Text,
            label: Some((*line).into()),
            bounds: Some(Bounds { col: 0, row: i as u16 + 2, cols: line.len() as u16, rows: 1 }),
            ..Element::new(format!("line {i}"))
        });
        // It isn't live. Each new line is announced by itself instead.
        let log = Element {
            role: Role::Log,
            label: Some("Progress".into()),
            children: lines.collect(),
            ..Element::new("log")
        };
        Tree {
            root: Element {
                role: Role::Group,
                label: Some("Website".into()),
                children: vec![button, log],
                ..Element::new("root")
            },
            focus: "deploy".into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J\x1b[7m[ Deploy ]\x1b[0m\r\n");
        for line in &self.log {
            print!("\r\n{line}");
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn deploy(&mut self) {
        if !self.is_deploying {
            self.log.clear();
            self.is_deploying = true;
        }
    }

    /// Runs when a step is done.
    fn tick(&mut self, client: &Client) {
        let line = STEPS[self.log.len()];
        self.log.push(line);
        let _ = client.announce(line, Priority::Polite);
        self.is_deploying = self.log.len() < STEPS.len();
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
    let client = Client::start("deploy");
    let mut app = App::default();
    let receiver = read_input();
    loop {
        app.draw(&client)?;
        let wait = if app.is_deploying { GAP } else { Duration::MAX };
        let input = match receiver.recv_timeout(wait) {
            Ok(input) => input,
            Err(RecvTimeoutError::Timeout) => {
                app.tick(&client);
                continue;
            }
            Err(RecvTimeoutError::Disconnected) => break,
        };
        let is_message = client.feed(&input);
        for _ in client.drain_actions() {
            app.deploy();
        }
        if is_message {
            continue;
        }
        match &input[..] {
            b" " | b"\r" => app.deploy(), // Space and Enter
            b"" | b"\x03" => break,       // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
