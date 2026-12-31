use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionKind, ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

/// Each part of the document: the row that it starts on, its role and its text.
const BLOCKS: [(usize, Role, &str); 8] = [
    (0, Role::Heading, "Notes"),
    (
        2,
        Role::Paragraph,
        "Notes keeps your ideas in one place, and\nsyncs them between your devices.",
    ),
    (5, Role::Heading, "Install"),
    (7, Role::Code, "make install\nnotes login"),
    (10, Role::Note, "Your old notes aren't changed."),
    (12, Role::Heading, "Syncing"),
    (14, Role::Paragraph, "Notes sync every hour, and you can work\noffline in between."),
    (17, Role::Image, "A laptop and a phone, both connected to a server"),
];
const DRAWING: &str = "[Laptop] <--> [Server] <--> [Phone]";
const HEIGHT: usize = 12; // how many rows fit on the screen

/// The row after a block.
fn end(i: usize) -> usize {
    BLOCKS[i].0 + BLOCKS[i].2.lines().count()
}

struct App {
    current: usize,
    top: usize, // the first block on the screen
}

impl App {
    /// The last block that fits on the screen.
    fn last(&self) -> usize {
        let bottom = BLOCKS[self.top].0 + HEIGHT;
        (self.top..BLOCKS.len()).rfind(|&i| end(i) <= bottom).unwrap_or(self.top)
    }

    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let first = BLOCKS[self.top].0;
        let mut children = Vec::new();
        for (row, role, text) in &BLOCKS[self.top..=self.last()] {
            let mut element = Element::new(*role, format!("row {row}"));
            if *role == Role::Code {
                element.value = Some(text.to_string()); // code keeps its line breaks
            } else {
                element.label = Some(text.replace('\n', " ")); // they're only there to fit the screen
            }
            if *role == Role::Heading {
                element.level = Some(if *row == 0 { 1 } else { 2 });
            }
            element.bounds = Some(Bounds {
                col: 0,
                row: (row - first) as u16,
                cols: 50,
                rows: text.lines().count() as u16,
            });
            children.push(element);
        }
        let (last, length) = (end(self.last()), end(BLOCKS.len() - 1));
        Tree {
            root: Element {
                label: Some("README.md".into()),
                description: Some(format!("Lines {} to {last} of {length}", first + 1)),
                actions: vec![ActionName::ScrollUp, ActionName::ScrollDown],
                bounds: Some(Bounds { col: 0, row: 0, cols: 50, rows: HEIGHT as u16 }),
                children,
                ..Element::new(Role::Document, "document")
            },
            focus: format!("row {}", BLOCKS[self.current].0),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J");
        for (i, (_, role, text)) in BLOCKS.iter().enumerate().take(self.last() + 1).skip(self.top) {
            let marker = if i == self.current { ">" } else { " " };
            let style = match role {
                Role::Heading => "\x1b[1m",
                Role::Code => "\x1b[36m",
                Role::Note => "Note: ",
                _ => "",
            };
            for line in if *role == Role::Image { DRAWING } else { text }.lines() {
                print!("{marker} {style}{line}\x1b[0m\r\n");
            }
            print!("\r\n");
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    /// Moves to a block, and scrolls until all of it is on the screen.
    fn go(&mut self, to: usize) {
        self.current = to.min(BLOCKS.len() - 1);
        self.top = self.top.min(self.current);
        while self.last() < self.current {
            self.top += 1;
        }
    }

    fn page_down(&mut self) {
        let next = self.last() + 1;
        if next < BLOCKS.len() {
            self.top = next;
        }
        self.go(next);
    }

    fn page_up(&mut self) {
        let before = self.top.saturating_sub(1);
        self.top = 0;
        while self.last() < before {
            self.top += 1;
        }
        self.current = self.top;
    }
}

fn is_heading(i: &usize) -> bool {
    BLOCKS[*i].1 == Role::Heading
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("reader");
    let mut app = App { current: 0, top: 0 };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            if matches!(action.kind, ActionKind::ScrollDown) {
                app.page_down();
            } else {
                app.page_up();
            }
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b"\x1b[A" => app.go(app.current.saturating_sub(1)), // Up
            b"\x1b[B" => app.go(app.current + 1),               // Down
            b"\x1b[5~" => app.page_up(),                        // Page Up
            b"\x1b[6~" => app.page_down(),                      // Page Down
            b"\x1b[H" => app.go(0),                             // Home
            b"\x1b[F" => app.go(BLOCKS.len() - 1),              // End
            b"h" => {
                // the next heading, if there is one
                let next = (app.current + 1..BLOCKS.len()).find(is_heading);
                app.go(next.unwrap_or(app.current));
            }
            b"H" => {
                // the previous heading
                let previous = (0..app.current).rfind(is_heading);
                app.go(previous.unwrap_or(app.current));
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
