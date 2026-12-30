use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{Action, ActionKind, ActionName, Bounds, Checked, Client, Element, Role, Tree};
use std::collections::HashSet;
use std::io::{self, Read, Write};

const SECTIONS: [(&str, [&str; 2]); 3] = [
    ("Appearance", ["Dark theme", "Compact rows"]),
    ("Editor", ["Word wrap", "Line numbers"]),
    ("Privacy", ["Crash reports", "Usage statistics"]),
];

struct App {
    /// The settings that are on, and the sections that are open.
    on: HashSet<&'static str>,
    focus: &'static str,
}

impl App {
    /// What's on the screen: the headings, and the settings in open sections.
    fn rows(&self) -> Vec<&'static str> {
        let mut rows = vec![];
        for (section, settings) in SECTIONS {
            rows.push(section);
            if self.on.contains(section) {
                rows.extend(settings);
            }
        }
        rows
    }

    /// Where a heading or a setting is on the screen.
    fn bounds(&self, key: &str, col: u16, width: usize) -> Option<Bounds> {
        let row = self.rows().iter().position(|row| *row == key)?;
        Some(Bounds { col, row: row as u16 + 1, cols: width as u16, rows: 1 })
    }

    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let mut children = vec![];
        for (section, settings) in SECTIONS {
            let open = self.on.contains(section);
            let panel = format!("{section} settings");
            let toggle = if open { ActionName::Collapse } else { ActionName::Expand };
            let button = Element {
                label: Some(section.into()), // without the arrow in front of it
                expanded: Some(open),
                controls: if open { vec![panel.clone()] } else { vec![] },
                actions: vec![ActionName::Click, toggle],
                bounds: self.bounds(section, 0, section.len() + 2),
                ..Element::new(Role::Button, section)
            };
            children.push(Element {
                level: Some(1),
                children: vec![button],
                ..Element::new(Role::Heading, format!("{section} heading"))
            });
            if open {
                children.push(Element {
                    label: Some(section.into()),
                    children: settings.map(|setting| self.describe_setting(setting)).into(),
                    ..Element::new(Role::Region, panel)
                });
            }
        }
        Tree {
            root: Element {
                label: Some("Settings".into()),
                children,
                ..Element::new(Role::Group, "root")
            },
            focus: self.focus.into(),
            ..Tree::default()
        }
    }

    fn describe_setting(&self, setting: &str) -> Element {
        let on = self.on.contains(setting);
        Element {
            label: Some(setting.into()),
            checked: Some(if on { Checked::True } else { Checked::False }),
            actions: vec![ActionName::Click],
            bounds: self.bounds(setting, 2, setting.len() + 4),
            ..Element::new(Role::Checkbox, setting)
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[JSettings\r\n");
        for row in self.rows() {
            let indent = if is_section(row) { "" } else { "  " };
            let mark = match (is_section(row), self.on.contains(row)) {
                (true, true) => "▾",
                (true, false) => "▸",
                (false, true) => "[x]",
                (false, false) => "[ ]",
            };
            let style = if row == self.focus { "\x1b[7m" } else { "" };
            print!("{indent}{style}{mark} {row}\x1b[0m\r\n");
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn step(&mut self, step: isize) {
        let rows = self.rows();
        let row = rows.iter().position(|row| *row == self.focus).unwrap_or(0) as isize;
        self.focus = rows[(row + step).rem_euclid(rows.len() as isize) as usize];
    }

    /// Opens or closes a section, or changes a setting.
    fn toggle(&mut self) {
        if !self.on.remove(self.focus) {
            self.on.insert(self.focus);
        }
    }

    fn on_action(&mut self, action: Action) {
        let Some(key) = self.rows().into_iter().find(|row| *row == action.key) else {
            return;
        };
        self.focus = key;
        match action.kind {
            ActionKind::Expand => {
                self.on.insert(key);
            }
            ActionKind::Collapse => {
                self.on.remove(key);
            }
            _ => self.toggle(),
        }
    }
}

fn is_section(row: &str) -> bool {
    SECTIONS.iter().any(|(section, _)| *section == row)
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("settings");
    let mut app = App { on: HashSet::from(["Word wrap"]), focus: "Appearance" };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            app.on_action(action);
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b" " => app.toggle(),
            b"\r" if is_section(app.focus) => app.toggle(), // Enter
            b"\t" => app.step(1),
            b"\x1b[Z" => app.step(-1), // Shift+Tab
            b"" | b"\x03" => break,    // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
