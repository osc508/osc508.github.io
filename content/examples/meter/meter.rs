use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::thread;
use std::time::{Duration, Instant};

const METERS: [&str; 3] = ["CPU", "Memory", "Disk"];
// A real program would ask the system for these. Each line is one reading.
const READINGS: [[u8; 3]; 5] =
    [[30, 72, 55], [45, 81, 55], [38, 92, 56], [60, 94, 56], [35, 78, 56]];
const GAP: Duration = Duration::from_secs(3); // between two readings
const HIGH: u8 = 90;
const WIDTH: u16 = 33;

#[derive(Default)]
struct App {
    reading: usize,
    focus: usize,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let meter = |(i, name): (usize, &&str)| Element {
            label: Some((*name).into()), // without the number
            description: self.is_high(i).then(|| "Almost full".into()), // it's red on the screen
            num: Some(READINGS[self.reading][i].into()),
            min: Some(0.0),
            max: Some(100.0),
            bounds: Some(Bounds { col: 0, row: i as u16 + 1, cols: WIDTH, rows: 1 }),
            ..Element::new(Role::Meter, *name)
        };
        let mut children: Vec<_> = METERS.iter().enumerate().map(meter).collect();
        children
            .push(Element { value: Some(self.status()), ..Element::new(Role::Status, "status") });
        Tree {
            root: Element {
                label: Some("Server".into()),
                children,
                ..Element::new(Role::Group, "root")
            },
            focus: METERS[self.focus].into(),
            ..Tree::default()
        }
    }

    fn is_high(&self, i: usize) -> bool {
        READINGS[self.reading][i] >= HIGH
    }

    fn status(&self) -> String {
        let high = (0..METERS.len()).find(|i| self.is_high(*i));
        high.map_or(String::new(), |i| format!("{} is almost full", METERS[i]))
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[JServer\r\n");
        for (i, name) in METERS.iter().enumerate() {
            let number = READINGS[self.reading][i];
            let filled = (number / 5) as usize;
            let bar = "#".repeat(filled) + &"-".repeat(20 - filled);
            let reverse = if i == self.focus { "\x1b[7m" } else { "" };
            let red = if self.is_high(i) { "\x1b[31m" } else { "" };
            print!("{reverse}{red}{name:8}{bar} {number:3}%\x1b[0m\r\n");
        }
        print!("\r\n{}", self.status());
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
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
    let client = Client::start("monitor");
    let mut app = App::default();
    let receiver = read_input();
    let mut due = Instant::now() + GAP; // when the next reading is
    loop {
        app.draw(&client)?;
        let input = match receiver.recv_timeout(due.saturating_duration_since(Instant::now())) {
            Ok(input) => input,
            Err(RecvTimeoutError::Timeout) => {
                app.reading = (app.reading + 1) % READINGS.len();
                due += GAP;
                continue;
            }
            Err(RecvTimeoutError::Disconnected) => break,
        };
        if client.feed(&input) {
            continue; // a message from the terminal
        }
        match &input[..] {
            b"\x1b[A" => app.focus = app.focus.saturating_sub(1), // Up
            b"\x1b[B" => app.focus = (app.focus + 1).min(METERS.len() - 1), // Down
            b"" | b"\x03" => break,                               // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
