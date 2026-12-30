use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionKind, ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const FIELDS: [(&str, i32); 2] = [("Hours", 23), ("Minutes", 59)]; // and the highest number
const WIDTH: u16 = 13;

struct App {
    values: [i32; 2],
    focus: usize,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let children: Vec<Element> = FIELDS
            .iter()
            .enumerate()
            .map(|(i, &(name, highest))| Element {
                label: Some(name.into()),
                num: Some(self.values[i].into()), // a number, so without the zero in "07"
                min: Some(0.0),
                max: Some(highest.into()),
                step: Some(1.0),
                actions: vec![ActionName::Increment, ActionName::Decrement],
                bounds: Some(Bounds {
                    col: 0,
                    row: i as u16 + 1,
                    cols: WIDTH,
                    rows: 1,
                }),
                ..Element::new(Role::SpinButton, name)
            })
            .collect();
        Tree {
            root: Element {
                label: Some("Alarm".into()),
                children,
                ..Element::new(Role::Group, "alarm")
            },
            focus: FIELDS[self.focus].0.into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[JAlarm\r\n");
        for (i, (name, _)) in FIELDS.iter().enumerate() {
            let style = if i == self.focus { "\x1b[7m" } else { "" };
            print!("{style}{name:9}[{:02}]\x1b[0m\r\n", self.values[i]);
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    /// Goes around at both ends: after 59 comes 0.
    fn change(&mut self, step: i32) {
        let value = &mut self.values[self.focus];
        *value = (*value + step).rem_euclid(FIELDS[self.focus].1 + 1);
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("alarm");
    let mut app = App { values: [7, 30], focus: 0 };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            if let Some(i) = FIELDS.iter().position(|(name, _)| *name == action.key) {
                app.focus = i;
                app.change(if matches!(action.kind, ActionKind::Increment) { 1 } else { -1 });
            }
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b"\t" | b"\x1b[Z" => app.focus = 1 - app.focus, // Tab, Shift+Tab
            b"\x1b[A" => app.change(1),                     // Up
            b"\x1b[B" => app.change(-1),                    // Down
            b"\x1b[5~" => app.change(5),                    // Page Up
            b"\x1b[6~" => app.change(-5),                   // Page Down
            b"\x1b[H" => app.values[app.focus] = 0,         // Home
            b"\x1b[F" => app.values[app.focus] = FIELDS[app.focus].1, // End
            b"" | b"\x03" => break,                         // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
