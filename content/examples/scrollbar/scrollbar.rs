use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionKind, ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const RULES: [&str; 12] = [
    "Welcome to the community garden.",
    "Each plot is 3 metres by 4.",
    "Plots are given out in March.",
    "Water your plot in the morning.",
    "The shed has tools for everybody.",
    "Clean the tools before you put them back.",
    "Compost goes in the green bin.",
    "Dogs have to stay on a lead.",
    "The gate closes at sunset.",
    "Bring your own gloves and seeds.",
    "Harvest day is in early September.",
    "Questions? Ask Kim at plot 7.",
];
const ROWS: usize = 5; // how many lines fit on the screen
const WIDTH: u16 = 42;
const LAST: usize = RULES.len() - ROWS; // the furthest that it scrolls

#[derive(Default)]
struct App {
    /// The first line on the screen.
    top: usize,
    /// The line that the user is on.
    current: usize,
    /// Whether the focus is there instead of in the text.
    on_scrollbar: bool,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let top = self.top;
        let line = |i: usize| Element {
            label: Some(RULES[top + i].into()),
            bounds: Some(Bounds { col: 0, row: i as u16, cols: WIDTH, rows: 1 }),
            ..Element::new(Role::Text, format!("line {}", top + i + 1))
        };
        let panel = Element {
            label: Some("Rules".into()),
            description: Some(format!("Lines {} to {} of {}", top + 1, top + ROWS, RULES.len())),
            actions: vec![ActionName::ScrollUp, ActionName::ScrollDown],
            bounds: Some(Bounds { col: 0, row: 0, cols: WIDTH, rows: ROWS as u16 }),
            children: (0..ROWS).map(line).collect(),
            ..Element::new(Role::Group, "rules")
        };
        let scrollbar = Element {
            label: Some("Rules".into()),
            num: Some(top as f64),
            min: Some(0.0),
            max: Some(LAST as f64),
            step: Some(1.0),
            controls: vec!["rules".into()],
            actions: vec![ActionName::Increment, ActionName::Decrement],
            bounds: Some(Bounds { col: WIDTH + 1, row: 0, cols: 1, rows: ROWS as u16 }),
            ..Element::new(Role::Scrollbar, "scrollbar")
        };
        let line = format!("line {}", self.current + 1);
        Tree {
            root: Element {
                label: Some("Garden".into()),
                children: vec![panel, scrollbar],
                ..Element::new(Role::Region, "root")
            },
            focus: if self.on_scrollbar { "scrollbar".into() } else { line },
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J");
        let thumb = self.top * 3 / LAST; // it's two rows high
        for i in 0..ROWS {
            let (line, width) = (RULES[self.top + i], WIDTH as usize);
            let is_current = !self.on_scrollbar && self.top + i == self.current;
            let style = if is_current { "\x1b[7m" } else { "" };
            let colour = if self.on_scrollbar { "\x1b[36m" } else { "" };
            let bar = if i == thumb || i == thumb + 1 { "█" } else { "│" };
            print!("{style}{line:width$}\x1b[0m {colour}{bar}\x1b[0m\r\n");
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    /// Moves the focus this many lines, and scrolls if the new one isn't on the screen.
    fn go(&mut self, lines: isize) {
        self.current = self.current.saturating_add_signed(lines).min(RULES.len() - 1);
        self.top = self.top.clamp((self.current + 1).saturating_sub(ROWS), self.current);
    }

    /// Scrolls this many lines, and keeps the current line on the screen.
    fn scroll(&mut self, lines: isize) {
        self.top = self.top.saturating_add_signed(lines).min(LAST);
        self.current = self.current.clamp(self.top, self.top + ROWS - 1);
    }

    fn press(&mut self, key: &[u8]) {
        let lines = match key {
            b"\x1b[A" => -1,                      // Up
            b"\x1b[B" => 1,                       // Down
            b"\x1b[5~" => -(ROWS as isize),       // Page Up
            b"\x1b[6~" => ROWS as isize,          // Page Down
            b"\x1b[H" => -(RULES.len() as isize), // Home
            b"\x1b[F" => RULES.len() as isize,    // End
            // Tab and Shift+Tab
            b"\t" | b"\x1b[Z" => {
                self.on_scrollbar = !self.on_scrollbar;
                return;
            }
            _ => return,
        };
        if self.on_scrollbar {
            self.scroll(lines);
        } else {
            self.go(lines);
        }
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("garden");
    let mut app = App::default();
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            match action.kind {
                ActionKind::ScrollUp => app.scroll(-(ROWS as isize)),
                ActionKind::ScrollDown => app.scroll(ROWS as isize),
                ActionKind::Increment => app.scroll(1),
                ActionKind::Decrement => app.scroll(-1),
                _ => {}
            }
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
