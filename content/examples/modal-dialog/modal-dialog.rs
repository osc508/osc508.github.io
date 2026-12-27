use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Client, Element, Role, Selection, Tree};
use std::io::{self, Read, Write};

const FIELDS: [(&str, &str); 5] = [
    ("street", "Street"),
    ("city", "City"),
    ("state", "State"),
    ("zip", "Zip"),
    ("instructions", "Special instructions"),
];
const BUTTONS: [(&str, &str, u16); 3] = [
    ("verify", "Verify Address", 19),
    ("add", "Add", 38),
    ("cancel", "Cancel", 46),
];
const HINT: [&str; 2] = [
    "For example, gate code or other information",
    "to help the driver find you",
];
const WIDTH: usize = 30; // of a field

struct App {
    address: String,
    opened: bool,
    focus: &'static str,
    values: [String; 5],
    /// Where the caret is in the field that has the focus.
    caret: usize,
    status: &'static str,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let children = if self.opened {
            let mut children: Vec<Element> = (0..FIELDS.len()).map(|i| self.field(i)).collect();
            children.push(Element {
                role: Role::Text,
                label: Some(HINT.join(" ")),
                bounds: Some(Bounds { col: 13, row: 10, cols: 43, rows: 2 }),
                ..Element::new("hint")
            });
            children.push(Element {
                role: Role::Status,
                value: Some(self.status.into()),
                ..Element::new("status")
            });
            children.extend(BUTTONS.map(|(key, label, col)| button(key, label, col, 13)));
            // Only the dialog, and not what's behind it.
            vec![Element {
                role: Role::Dialog,
                label: Some("Add Delivery Address".into()),
                actions: vec![ActionName::Dismiss],
                bounds: Some(Bounds { col: 2, row: 4, cols: 56, rows: 11 }),
                children,
                ..Element::new("dialog")
            }]
        } else {
            let cols = self.address.len() as u16;
            vec![
                Element {
                    role: Role::Text,
                    label: Some(self.address.clone()),
                    bounds: Some(Bounds { col: 0, row: 0, cols, rows: 1 }),
                    ..Element::new("address")
                },
                button("open", "Add Delivery Address", 0, 2),
            ]
        };
        Tree {
            root: Element {
                role: Role::Group,
                label: Some("Checkout".into()),
                children,
                ..Element::new("root")
            },
            focus: self.focus.into(),
            ..Tree::default()
        }
    }

    fn field(&self, i: usize) -> Element {
        let (key, label) = FIELDS[i];
        let caret = Selection { anchor: self.caret, focus: self.caret };
        Element {
            role: Role::Textbox,
            label: Some(label.into()),
            described_by: (key == "instructions").then(|| "hint".into()).into_iter().collect(),
            value: Some(self.values[i].clone()),
            selection: (key == self.focus).then_some(caret),
            actions: vec![ActionName::Focus],
            bounds: Some(Bounds { col: 26, row: 5 + i as u16, cols: WIDTH as u16, rows: 1 }),
            ..Element::new(key)
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[?25l\x1b[H\x1b[J{}", self.address);
        self.draw_button("open", "Add Delivery Address", 0, 2);
        if self.opened {
            draw_at(2, 4, &format!("┌─ Add Delivery Address {}┐", "─".repeat(31)));
            for row in 5..14 {
                draw_at(2, row, &format!("│{}│", " ".repeat(54)));
            }
            draw_at(2, 14, &format!("└{}┘", "─".repeat(54)));
            for (i, (_, label)) in FIELDS.iter().enumerate() {
                let label = format!("{label}:");
                let value = &self.values[i];
                let text = format!("{label:>21} \x1b[4m{value:<WIDTH$}\x1b[0m");
                draw_at(4, 5 + i as u16, &text);
            }
            draw_at(13, 10, HINT[0]);
            draw_at(13, 11, HINT[1]);
            draw_at(26, 12, self.status);
            for (key, label, col) in BUTTONS {
                self.draw_button(key, label, col, 13);
            }
            if let Some(i) = self.focused_field() {
                draw_at((26 + self.caret) as u16, 5 + i as u16, "\x1b[?25h"); // shows the cursor
            }
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn draw_button(&self, key: &str, label: &str, col: u16, row: u16) {
        let style = if key == self.focus { "\x1b[7m" } else { "" };
        draw_at(col, row, &format!("{style}[ {label} ]\x1b[0m"));
    }

    fn focused_field(&self) -> Option<usize> {
        FIELDS.iter().position(|(key, _)| *key == self.focus)
    }

    fn move_to(&mut self, key: &str) {
        let found = tab_order().into_iter().find(|other| *other == key);
        self.focus = found.unwrap_or("open");
        self.caret = self.focused_field().map_or(0, |i| self.values[i].len());
    }

    fn click(&mut self, key: &str) {
        match key {
            "verify" => {
                // A real program would look the address up.
                let complete = self.values[..4].iter().all(|value| !value.is_empty());
                self.status = if complete { "Address verified" } else { "Address incomplete" };
            }
            "open" => {
                self.opened = true;
                self.values = Default::default();
                self.status = "";
                self.move_to("street");
            }
            "add" | "cancel" => {
                if key == "add" {
                    let [street, city, ..] = &self.values;
                    self.address = format!("Delivery address: {street}, {city}");
                }
                self.opened = false;
                self.move_to("open"); // back to the button that opened the dialog
            }
            _ => {}
        }
    }

    fn press(&mut self, key: &str) {
        let field = self.focused_field();
        match (key, field) {
            // Escape
            ("\x1b", _) if self.opened => self.click("cancel"),
            // Tab and Shift+Tab
            ("\t" | "\x1b[Z", _) if self.opened => {
                let order = tab_order();
                let step = if key == "\t" { 1 } else { order.len() - 1 };
                let i = order.iter().position(|other| *other == self.focus).unwrap_or(0);
                self.move_to(order[(i + step) % order.len()]);
            }
            // Space and Enter
            (" " | "\r", None) => self.click(self.focus),
            // Left and Right
            ("\x1b[D", Some(_)) => self.caret = self.caret.saturating_sub(1),
            ("\x1b[C", Some(i)) => self.caret = (self.caret + 1).min(self.values[i].len()),
            // Backspace
            ("\x7f", Some(i)) if self.caret > 0 => {
                self.caret -= 1;
                self.values[i].remove(self.caret);
                self.status = "";
            }
            (_, Some(i)) if self.values[i].len() < WIDTH - 1 => {
                if let [character @ b' '..=b'~'] = key.as_bytes() {
                    self.values[i].insert(self.caret, char::from(*character));
                    self.caret += 1;
                    self.status = "";
                }
            }
            _ => {}
        }
    }
}

fn tab_order() -> Vec<&'static str> {
    let fields = FIELDS.iter().map(|(key, _)| *key);
    fields.chain(BUTTONS.iter().map(|(key, ..)| *key)).collect()
}

fn button(key: &str, label: &str, col: u16, row: u16) -> Element {
    Element {
        role: Role::Button,
        label: Some(label.into()),
        actions: vec![ActionName::Click],
        bounds: Some(Bounds { col, row, cols: label.len() as u16 + 4, rows: 1 }),
        ..Element::new(key)
    }
}

fn draw_at(col: u16, row: u16, text: &str) {
    print!("\x1b[{};{}H{text}", row + 1, col + 1);
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h"); // the alternate screen
    io::stdout().flush()?;
    let client = Client::start("checkout");
    let mut app = App {
        address: "No delivery address".into(),
        opened: false,
        focus: "open",
        values: Default::default(),
        caret: 0,
        status: "",
    };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            match action.name {
                ActionName::Dismiss => app.click("cancel"),
                ActionName::Focus => app.move_to(&action.key),
                _ => app.click(&action.key),
            }
        }
        if is_message {
            continue;
        }
        let input = String::from_utf8_lossy(&buffer[..length]);
        if length == 0 || input.contains('\x03') {
            break; // Ctrl+C
        }
        if input.starts_with('\x1b') {
            app.press(&input);
        } else {
            for key in input.chars() {
                app.press(&key.to_string());
            }
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
