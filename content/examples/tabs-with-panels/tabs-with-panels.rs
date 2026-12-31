use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Checked, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const TABS: [&str; 3] = ["General", "Display", "Sound"];
const COLS: [u16; 3] = [0, 10, 20]; // where each tab starts on the screen
const OPTIONS: [[&str; 2]; 3] = [
    ["Save when I leave", "Check spelling"],
    ["Line numbers", "Wrap long lines"],
    ["Ring the bell", "Typing sounds"],
];

struct App {
    tab: usize,
    focus: &'static str, // a tab or an option
    checked: Vec<&'static str>,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let tabs = TABS.iter().enumerate().map(|(i, name)| Element {
            label: Some((*name).into()),
            selected: Some(i == self.tab),
            pos: Some(i + 1),
            size: Some(TABS.len()),
            actions: vec![ActionName::Click],
            bounds: Some(Bounds { col: COLS[i], row: 0, cols: name.len() as u16 + 2, rows: 1 }),
            ..Element::new(Role::Tab, *name)
        });
        let options = OPTIONS[self.tab].iter().enumerate().map(|(i, option)| Element {
            label: Some((*option).into()),
            checked: Some(if self.checked.contains(option) {
                Checked::True
            } else {
                Checked::False
            }),
            actions: vec![ActionName::Click],
            bounds: Some(Bounds {
                col: 0,
                row: i as u16 + 2,
                cols: option.len() as u16 + 4,
                rows: 1,
            }),
            ..Element::new(Role::Checkbox, *option)
        });
        let tablist = Element {
            label: Some("Settings".into()),
            children: tabs.collect(),
            ..Element::new(Role::TabList, "tabs")
        };
        // Only the panel that's on the screen is in the tree.
        let panel = Element {
            label: Some(TABS[self.tab].into()),
            children: options.collect(),
            ..Element::new(Role::TabPanel, format!("panel {}", self.tab))
        };
        Tree {
            root: Element {
                label: Some("Notebook".into()),
                children: vec![tablist, panel],
                ..Element::new(Role::Group, "root")
            },
            focus: self.focus.into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J");
        for (i, name) in TABS.iter().enumerate() {
            let text = if i == self.tab { format!("[{name}]") } else { format!(" {name} ") };
            print!("\x1b[1;{}H{}{text}\x1b[0m", COLS[i] + 1, self.style(name));
        }
        print!("\r\n");
        for option in OPTIONS[self.tab] {
            let mark = if self.checked.contains(&option) { "x" } else { " " };
            print!("\r\n{}[{mark}] {option}\x1b[0m", self.style(option));
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn style(&self, key: &str) -> &str {
        if key == self.focus { "\x1b[7m" } else { "" }
    }

    fn press(&mut self, key: &[u8]) {
        let on_tabs = TABS.contains(&self.focus);
        let last = TABS.len() - 1;
        match key {
            b"\t" => self.move_by(1),
            b"\x1b[Z" => self.move_by(OPTIONS[self.tab].len()), // Shift+Tab
            b"\x1b[D" if on_tabs => self.show((self.tab + last) % TABS.len()), // Left
            b"\x1b[C" if on_tabs => self.show((self.tab + 1) % TABS.len()), // Right
            b" " if !on_tabs => self.toggle(),
            _ => {}
        }
    }

    /// Goes that many stops further, and past the last one to the tabs again.
    fn move_by(&mut self, step: usize) {
        let mut stops = vec![TABS[self.tab]];
        stops.extend(OPTIONS[self.tab]);
        let i = stops.iter().position(|stop| *stop == self.focus).unwrap_or(0);
        self.focus = stops[(i + step) % stops.len()];
    }

    fn show(&mut self, i: usize) {
        self.tab = i;
        self.focus = TABS[i];
    }

    fn toggle(&mut self) {
        match self.checked.iter().position(|option| *option == self.focus) {
            Some(i) => drop(self.checked.remove(i)),
            None => self.checked.push(self.focus),
        }
    }

    fn act(&mut self, key: &str) {
        if let Some(i) = TABS.iter().position(|name| *name == key) {
            self.show(i);
        } else if let Some(option) = OPTIONS[self.tab].into_iter().find(|option| *option == key) {
            self.focus = option;
            self.toggle();
        }
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("settings");
    let mut app =
        App { tab: 0, focus: "General", checked: vec!["Save when I leave", "Line numbers"] };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            app.act(&action.key);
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
