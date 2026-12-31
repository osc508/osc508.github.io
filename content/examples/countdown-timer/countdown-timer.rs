use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Client, Element, Priority, Role, Tree};
use std::io::{self, Read, Write};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::thread;
use std::time::{Duration, Instant};

const LENGTH: u32 = 20; // seconds
const GAP: Duration = Duration::from_secs(1); // between two ticks

struct App {
    left: u32,
    /// When the next tick is, while it's running.
    due: Option<Instant>,
    focus: &'static str,
    status: &'static str,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        // It isn't live, or the user would hear every second.
        let timer = Element {
            label: Some("Tea".into()),
            value: Some(self.clock()),
            bounds: Some(Bounds { col: 0, row: 0, cols: 9, rows: 1 }),
            ..Element::new(Role::Timer, "timer")
        };
        let button = |key: &str, label: &str, col| Element {
            label: Some(label.into()),
            actions: vec![ActionName::Click],
            bounds: Some(Bounds { col, row: 2, cols: 9, rows: 1 }),
            ..Element::new(Role::Button, key)
        };
        let status =
            Element { value: Some(self.status.into()), ..Element::new(Role::Status, "status") };
        Tree {
            root: Element {
                label: Some("Kitchen timer".into()),
                children: vec![
                    timer,
                    button("start", self.start_label(), 0),
                    button("reset", "Reset", 10),
                    status,
                ],
                ..Element::new(Role::Group, "root")
            },
            focus: self.focus.into(),
            ..Tree::default()
        }
    }

    fn start_label(&self) -> &'static str {
        if self.due.is_some() { "Pause" } else { "Start" }
    }

    /// The time that's left, for the screen.
    fn clock(&self) -> String {
        format!("{}:{:02}", self.left / 60, self.left % 60)
    }

    /// The time that's left, in words.
    fn spoken(&self) -> String {
        match self.left {
            1 => "1 second left".into(),
            left => format!("{left} seconds left"),
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        let style = |key: &str| if key == self.focus { "\x1b[7m" } else { "" };
        print!("\x1b[H\x1b[JTea  {}\r\n\r\n", self.clock());
        print!("{}[ {} ]\x1b[0m ", style("start"), self.start_label());
        print!("{}[ Reset ]\x1b[0m\r\n\r\n{}", style("reset"), self.status);
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    /// Runs every second.
    fn tick(&mut self, client: &Client) {
        self.left -= 1;
        self.due = self.due.map(|due| due + GAP);
        if self.left == 10 {
            let _ = client.announce(&self.spoken(), Priority::Polite);
        }
        if self.left == 0 {
            self.due = None;
            self.status = "Your tea is ready";
        }
    }

    fn press(&mut self, key: &str) {
        if key == "start" && self.due.is_some() {
            self.due = None; // pauses it
            return;
        }
        if key == "reset" || self.left == 0 {
            self.left = LENGTH;
            self.status = "";
        }
        self.due = (key == "start").then(|| Instant::now() + GAP);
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
    let client = Client::start("tea");
    let mut app = App { left: LENGTH, due: None, focus: "start", status: "" };
    let receiver = read_input();
    loop {
        app.draw(&client)?;
        let wait = app.due.map(|due| due.saturating_duration_since(Instant::now()));
        let input = match receiver.recv_timeout(wait.unwrap_or(Duration::MAX)) {
            Ok(input) => input,
            Err(RecvTimeoutError::Timeout) => {
                app.tick(&client);
                continue;
            }
            Err(RecvTimeoutError::Disconnected) => break,
        };
        let is_message = client.feed(&input);
        for action in client.drain_actions() {
            app.press(&action.key);
        }
        if is_message {
            continue;
        }
        match &input[..] {
            // Tab and Shift+Tab
            b"\t" | b"\x1b[Z" => {
                app.focus = if app.focus == "start" { "reset" } else { "start" };
            }
            b" " | b"\r" => app.press(app.focus), // Space and Enter
            b"t" => {
                let _ = client.announce(&app.spoken(), Priority::Polite);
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
