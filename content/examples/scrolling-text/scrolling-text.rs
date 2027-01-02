use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{Action, ActionKind, ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

/// The start of The Raven, by Edgar Allan Poe.
const POEM: [&str; 24] = [
    "Once upon a midnight dreary, while I pondered, weak and weary,",
    "Over many a quaint and curious volume of forgotten lore—",
    "While I nodded, nearly napping, suddenly there came a tapping,",
    "As of some one gently rapping, rapping at my chamber door.",
    "“’Tis some visitor,” I muttered, “tapping at my chamber door—",
    "Only this and nothing more.”",
    "Ah, distinctly I remember it was in the bleak December;",
    "And each separate dying ember wrought its ghost upon the floor.",
    "Eagerly I wished the morrow;—vainly I had sought to borrow",
    "From my books surcease of sorrow—sorrow for the lost Lenore—",
    "For the rare and radiant maiden whom the angels name Lenore—",
    "Nameless here for evermore.",
    "And the silken, sad, uncertain rustling of each purple curtain",
    "Thrilled me—filled me with fantastic terrors never felt before;",
    "So that now, to still the beating of my heart, I stood repeating",
    "“’Tis some visitor entreating entrance at my chamber door—",
    "Some late visitor entreating entrance at my chamber door;—",
    "This it is and nothing more.”",
    "Presently my soul grew stronger; hesitating then no longer,",
    "“Sir,” said I, “or Madam, truly your forgiveness I implore;",
    "But the fact is I was napping, and so gently you came rapping,",
    "And so faintly you came tapping, tapping at my chamber door,",
    "That I scarce was sure I heard you”—here I opened wide the door;—",
    "Darkness there and nothing more.",
];
const ROWS: usize = 8; // how many lines fit on the screen
const WIDTH: u16 = 66;
const LAST: usize = POEM.len() - ROWS; // the furthest that it scrolls

#[derive(Default)]
struct App {
    /// The first line on the screen.
    top: usize,
    /// The line that the user is on.
    current: usize,
}

impl App {
    /// Describes the whole poem to screen readers, with the lines that are out of view.
    fn describe(&self) -> Tree {
        let on_screen = self.top..self.top + ROWS;
        let line = |(i, line): (usize, &&str)| Element {
            label: Some((*line).into()),
            actions: vec![ActionName::ScrollIntoView],
            // Only a line that's on the screen has a place there.
            bounds: on_screen.contains(&i).then(|| Bounds {
                col: 0,
                row: (i - self.top) as u16,
                cols: WIDTH,
                rows: 1,
            }),
            ..Element::new(Role::Text, format!("line {}", i + 1))
        };
        let shown = format!("Lines {} to {} of {}", self.top + 1, self.top + ROWS, POEM.len());
        Tree {
            root: Element {
                label: Some("The Raven".into()),
                description: Some(shown),
                actions: vec![ActionName::ScrollUp, ActionName::ScrollDown],
                bounds: Some(Bounds { col: 0, row: 0, cols: WIDTH, rows: ROWS as u16 }),
                children: POEM.iter().enumerate().map(line).collect(),
                ..Element::new(Role::Region, "root")
            },
            focus: format!("line {}", self.current + 1),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J");
        for (i, line) in POEM.iter().enumerate().skip(self.top).take(ROWS) {
            let style = if i == self.current { "\x1b[7m" } else { "" };
            print!("{style}{line}\x1b[0m\r\n");
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    /// Scrolls as little as it takes to show a line.
    fn show(&mut self, line: usize) {
        self.top = self.top.clamp((line + 1).saturating_sub(ROWS), line);
    }

    /// Moves the focus this many lines, and scrolls if the new one isn't on the screen.
    fn go(&mut self, lines: isize) {
        self.current = self.current.saturating_add_signed(lines).min(POEM.len() - 1);
        self.show(self.current);
    }

    /// Scrolls this many lines, and keeps the focus on the screen.
    fn scroll(&mut self, lines: isize) {
        self.top = self.top.saturating_add_signed(lines).min(LAST);
        self.current = self.current.clamp(self.top, self.top + ROWS - 1);
    }

    fn press(&mut self, key: &[u8]) {
        match key {
            b"\x1b[A" => self.go(-1),                     // Up
            b"\x1b[B" => self.go(1),                      // Down
            b"\x1b[5~" => self.go(-(ROWS as isize)),      // Page Up
            b"\x1b[6~" => self.go(ROWS as isize),         // Page Down
            b"\x1b[H" => self.go(-(POEM.len() as isize)), // Home
            b"\x1b[F" => self.go(POEM.len() as isize),    // End
            _ => {}
        }
    }

    fn act(&mut self, action: &Action) {
        match action.kind {
            // A screen reader has got to this line. The focus stays where it is.
            ActionKind::ScrollIntoView => {
                let number = action.key.strip_prefix("line ").and_then(|n| n.parse::<usize>().ok());
                if let Some(number) = number {
                    self.show(number - 1);
                }
            }
            ActionKind::ScrollUp => self.scroll(-(ROWS as isize)),
            ActionKind::ScrollDown => self.scroll(ROWS as isize),
            _ => {}
        }
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("raven");
    let mut app = App::default();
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
