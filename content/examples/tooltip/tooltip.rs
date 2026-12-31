use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

/// A button, with its tooltip and what it says when it's done.
struct Button {
    label: &'static str,
    tooltip: &'static str,
    done: &'static str,
}

const BUTTONS: [Button; 3] = [
    Button {
        label: "Fetch",
        tooltip: "Gets new commits, but leaves your files alone",
        done: "Fetched",
    },
    Button {
        label: "Pull",
        tooltip: "Gets new commits and adds them to your branch",
        done: "Pulled",
    },
    Button { label: "Push", tooltip: "Sends your commits to the server", done: "Pushed" },
];

struct App {
    focus: usize,
    is_open: bool, // whether the tooltip of the button with the focus is showing
    status: &'static str,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let mut children = Vec::new();
        for (i, Button { label, tooltip, .. }) in BUTTONS.iter().enumerate() {
            let has_tooltip = self.is_open && i == self.focus;
            let (col, cols) = (left(i), label.len() as u16 + 4);
            children.push(Element {
                label: Some((*label).into()),
                described_by: if has_tooltip { vec!["tooltip".into()] } else { vec![] },
                actions: vec![ActionName::Click],
                bounds: Some(Bounds { col, row: 0, cols, rows: 1 }),
                ..Element::new(Role::Button, *label)
            });
            if has_tooltip {
                let cols = tooltip.len() as u16 + 4;
                children.push(Element {
                    label: Some((*tooltip).into()),
                    actions: vec![ActionName::Dismiss],
                    bounds: Some(Bounds { col, row: 1, cols, rows: 3 }),
                    ..Element::new(Role::Tooltip, "tooltip")
                });
            }
        }
        children.push(Element {
            value: Some(self.status.into()),
            ..Element::new(Role::Status, "status")
        });
        Tree {
            root: Element {
                label: Some("Repository".into()),
                children,
                ..Element::new(Role::Group, "root")
            },
            focus: BUTTONS[self.focus].label.into(), // never the tooltip
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J");
        for (i, Button { label, .. }) in BUTTONS.iter().enumerate() {
            let highlight = if i == self.focus { "\x1b[7m" } else { "" };
            print!("{highlight}[ {label} ]\x1b[0m ");
        }
        if self.is_open {
            let tooltip = BUTTONS[self.focus].tooltip;
            let line = "─".repeat(tooltip.len() + 2);
            draw_at(left(self.focus), 1, &format!("┌{line}┐"));
            draw_at(left(self.focus), 2, &format!("│ {tooltip} │"));
            draw_at(left(self.focus), 3, &format!("└{line}┘"));
        }
        draw_at(0, 5, self.status);
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn move_to(&mut self, i: usize) {
        self.focus = i % BUTTONS.len();
        self.is_open = true;
    }

    fn press(&mut self, i: usize) {
        self.status = BUTTONS[i].done; // a real program would run Git here
    }
}

/// The column that a button starts in, and its tooltip too.
fn left(i: usize) -> u16 {
    BUTTONS[..i].iter().map(|button| button.label.len() as u16 + 5).sum()
}

fn draw_at(col: u16, row: u16, text: &str) {
    print!("\x1b[{};{}H{text}", row + 1, col + 1);
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("repository");
    let mut app = App { focus: 0, is_open: true, status: "" };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            match BUTTONS.iter().position(|button| button.label == action.key) {
                Some(i) => app.press(i),
                None => app.is_open = false,
            }
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b"\t" => app.move_to(app.focus + 1),
            b"\x1b[Z" => app.move_to(app.focus + BUTTONS.len() - 1), // Shift+Tab
            b"\x1b" => app.is_open = false,                          // Escape
            b" " | b"\r" => app.press(app.focus),
            b"" | b"\x03" => break, // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
