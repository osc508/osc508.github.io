use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{Action, ActionKind, ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const FILES: [(&str, [&str; 3]); 3] = [
    ("groceries.txt", ["Oat milk and bread", "Tomatoes", "Dark chocolate"]),
    ("to-do.txt", ["Water the plants", "Call Sam", "Book a train to Malmö"]),
    ("birthdays.txt", ["Kim, 4 March", "Ada, 19 June", "Sam, 2 November"]),
];
const TOTAL: u16 = 50; // columns for both panes
const LEAST: u16 = 20; // percent for the left pane
const MOST: u16 = 80;
const STEP: u16 = 10;

struct App {
    /// Percent for the left pane.
    split: u16,
    current: usize,
    /// Whether the focus is on the splitter instead of the list.
    on_splitter: bool,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let (name, lines) = FILES[self.current];
        let option = |(i, (name, _)): (usize, &(&str, _))| Element {
            label: Some((*name).into()), // the whole name, even if the pane is too narrow for it
            selected: Some(i == self.current),
            pos: Some(i + 1),
            size: Some(FILES.len()),
            actions: vec![ActionName::Click],
            bounds: Some(Bounds { col: 0, row: i as u16, cols: self.cols(), rows: 1 }),
            ..Element::new(Role::Option, *name)
        };
        let files = Element {
            label: Some("Files".into()),
            children: FILES.iter().enumerate().map(option).collect(),
            ..Element::new(Role::Listbox, "files")
        };
        let splitter = Element {
            label: Some("Files".into()), // the pane that it makes wider
            num: Some(self.split.into()),
            min: Some(LEAST.into()),
            max: Some(MOST.into()),
            step: Some(STEP.into()),
            controls: vec!["files".into()],
            actions: vec![ActionName::Increment, ActionName::Decrement],
            bounds: Some(Bounds { col: self.cols(), row: 0, cols: 1, rows: FILES.len() as u16 }),
            ..Element::new(Role::Separator, "splitter")
        };
        let line = |(i, line): (usize, &&str)| Element {
            label: Some((*line).into()),
            ..Element::new(Role::Text, format!("line {i}"))
        };
        let preview = Element {
            label: Some(name.into()),
            children: lines.iter().enumerate().map(line).collect(),
            ..Element::new(Role::Group, "preview")
        };
        Tree {
            root: Element {
                label: Some("Notes".into()),
                children: vec![files, splitter, preview],
                ..Element::new(Role::Region, "root")
            },
            focus: if self.on_splitter { "splitter" } else { name }.into(),
            ..Tree::default()
        }
    }

    /// The width of the left pane.
    fn cols(&self) -> u16 {
        TOTAL * self.split / 100
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        // Cuts the text off or adds spaces to it, so that it fills the pane.
        let fit = |text: &str, cols: u16| format!("{text:width$.width$}", width = cols as usize);
        print!("\x1b[H\x1b[J");
        for (i, (name, _)) in FILES.iter().enumerate() {
            let marker = if i == self.current { ">" } else { " " };
            let left = fit(&format!("{marker} {name}"), self.cols());
            let right = fit(FILES[self.current].1[i], TOTAL - self.cols());
            let style = if i == self.current && !self.on_splitter { "\x1b[7m" } else { "" };
            let bar = if self.on_splitter { "\x1b[7m│" } else { "│" };
            print!("{style}{left}\x1b[0m{bar}\x1b[0m {right}\r\n");
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn resize(&mut self, to: u16) {
        self.split = to.clamp(LEAST, MOST);
    }

    fn press(&mut self, key: &[u8]) {
        match key {
            b"\t" | b"\x1b[Z" => self.on_splitter = !self.on_splitter, // Tab and Shift+Tab
            b"\x1b[D" if self.on_splitter => self.resize(self.split - STEP), // Left
            b"\x1b[C" if self.on_splitter => self.resize(self.split + STEP), // Right
            b"\x1b[H" if self.on_splitter => self.resize(LEAST),       // Home
            b"\x1b[F" if self.on_splitter => self.resize(MOST),        // End
            b"\x1b[A" if !self.on_splitter => self.current = self.current.saturating_sub(1), // Up
            b"\x1b[B" if !self.on_splitter => {
                self.current = (self.current + 1).min(FILES.len() - 1); // Down
            }
            _ => {}
        }
    }

    fn act(&mut self, action: &Action) {
        if action.kind == ActionKind::Increment {
            self.resize(self.split + STEP);
        } else if action.kind == ActionKind::Decrement {
            self.resize(self.split - STEP);
        } else if let Some(i) = FILES.iter().position(|(name, _)| *name == action.key) {
            self.current = i;
        }
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("notes");
    let mut app = App { split: 40, current: 0, on_splitter: false };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            app.act(&action);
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
