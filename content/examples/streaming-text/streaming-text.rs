use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{Bounds, Client, Element, Role, Selection, Tree};
use std::io::{self, Read, Write};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::thread;
use std::time::Duration;

const REPLY: &str = "\
The test fails because the session expires too soon. It
lasts for 30 minutes, and the test moves the clock ahead
by an hour. I made the session last for two hours.";
const GAP: Duration = Duration::from_millis(100); // between two pieces of the reply

#[derive(Default)]
struct App {
    text: String,     // what the user is typing
    question: String, // what they sent
    length: usize,    // how much of the reply has arrived
    status: &'static str,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let mut conversation = Vec::new();
        if !self.question.is_empty() {
            conversation.push(Element {
                role: Role::Text,
                label: Some(self.question.clone()),
                bounds: Some(Bounds { col: 2, row: 0, cols: self.question.len() as u16, rows: 1 }),
                ..Element::new("question")
            });
        }
        if self.length > 0 {
            conversation.push(Element {
                role: Role::Text,
                label: Some(REPLY[..self.length].replace('\n', " ")),
                bounds: Some(Bounds { col: 0, row: 2, cols: 56, rows: 3 }),
                ..Element::new("reply")
            });
        }
        // It isn't live, because the reply changes all the time.
        let log = Element {
            role: Role::Log,
            label: Some("Conversation".into()),
            children: conversation,
            ..Element::new("log")
        };
        let status = Element {
            role: Role::Status,
            value: Some(self.status.into()),
            ..Element::new("status")
        };
        let caret = self.text.len();
        let message = Element {
            role: Role::Textbox,
            label: Some("Message".into()),
            value: Some(self.text.clone()),
            selection: Some(Selection { anchor: caret, focus: caret }),
            bounds: Some(Bounds { col: 2, row: 8, cols: 54, rows: 1 }),
            ..Element::new("message")
        };
        Tree {
            root: Element {
                role: Role::Group,
                label: Some("Assistant".into()),
                children: vec![log, status, message],
                ..Element::new("root")
            },
            focus: "message".into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J");
        if !self.question.is_empty() {
            print!("> {}", self.question);
        }
        let reply = REPLY[..self.length].replace('\n', "\r\n");
        print!("\x1b[3H{reply}\x1b[7H{}\x1b[9H> {}", self.status, self.text);
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn press(&mut self, key: u8) {
        match key {
            b'\r' => self.send(), // Enter
            b'\x7f' => {
                self.text.pop(); // Backspace
            }
            b' '..=b'~' if self.text.len() < 50 => self.text.push(key.into()),
            _ => {}
        }
    }

    fn send(&mut self) {
        if !self.text.is_empty() && self.status != "Working" {
            self.question = std::mem::take(&mut self.text);
            self.length = 0;
            self.status = "Working";
        }
    }

    /// Runs when a piece of the reply arrives.
    fn tick(&mut self) {
        self.length = (self.length + 6).min(REPLY.len());
        if self.length == REPLY.len() {
            self.status = "Reply finished";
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
    print!("\x1b[?1049h"); // the alternate screen
    io::stdout().flush()?;
    let client = Client::start("assistant");
    let mut app = App::default();
    let receiver = read_input();
    loop {
        app.draw(&client)?;
        let wait = if app.status == "Working" { GAP } else { Duration::MAX };
        let input = match receiver.recv_timeout(wait) {
            Ok(input) => input,
            Err(RecvTimeoutError::Timeout) => {
                app.tick();
                continue;
            }
            Err(RecvTimeoutError::Disconnected) => break,
        };
        if client.feed(&input) {
            continue; // a message from the terminal
        }
        match input[..] {
            [] | [3] => break, // Ctrl+C
            [0x1b, ..] => {}   // an arrow key
            _ => input.iter().for_each(|key| app.press(*key)),
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
