use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const TABS: [&str; 3] = ["Local branches", "Remotes", "Tags"];
const COLS: [u16; 3] = [0, 17, 27]; // where each tab starts on the screen
const ITEMS: [&[&str]; 3] = [
    &["main", "login-redirect", "dark-mode"],
    &["origin", "upstream"],
    &["v1.0.0", "v1.1.0", "v2.0.0"],
];

#[derive(Default)]
struct App {
    tab: usize,
    current: [usize; 3], // the item that the user is on in each tab
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let items = ITEMS[self.tab];
        let current = self.current[self.tab];
        let tabs = TABS.iter().enumerate().map(|(i, name)| Element {
            role: Role::Tab,
            label: Some((*name).into()),
            selected: Some(i == self.tab),
            pos: Some(i + 1),
            size: Some(TABS.len()),
            actions: vec![ActionName::Click],
            bounds: Some(Bounds { col: COLS[i], row: 0, cols: name.len() as u16 + 2, rows: 1 }),
            ..Element::new(format!("tab {i}"))
        });
        let options = items.iter().enumerate().map(|(i, item)| Element {
            role: Role::Option,
            label: Some((*item).into()),
            selected: Some(i == current),
            pos: Some(i + 1),
            size: Some(items.len()),
            actions: vec![ActionName::Click],
            bounds: Some(Bounds {
                col: 0,
                row: i as u16 + 2,
                cols: item.len() as u16 + 2,
                rows: 1,
            }),
            ..Element::new(*item)
        });
        let tablist = Element {
            role: Role::TabList,
            label: Some("Branches".into()),
            children: tabs.collect(),
            ..Element::new("tabs")
        };
        // The list has the tab's name, because the focus never goes to the tab.
        let listbox = Element {
            role: Role::Listbox,
            label: Some(TABS[self.tab].into()),
            children: options.collect(),
            ..Element::new(TABS[self.tab])
        };
        Tree {
            root: Element {
                role: Role::Group,
                label: Some("Repository".into()),
                children: vec![tablist, listbox],
                ..Element::new("root")
            },
            focus: items[current].into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J");
        for (i, name) in TABS.iter().enumerate() {
            let style = if i == self.tab { "\x1b[7m" } else { "" };
            print!("\x1b[1;{}H{style} {name} \x1b[0m", COLS[i] + 1);
        }
        print!("\r\n");
        for (i, item) in ITEMS[self.tab].iter().enumerate() {
            let marker = if i == self.current[self.tab] { ">" } else { " " };
            print!("\r\n{marker} {item}");
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn go_to(&mut self, i: usize) {
        self.current[self.tab] = i.min(ITEMS[self.tab].len() - 1);
    }

    fn act(&mut self, key: &str) {
        if let Some(i) = (0..TABS.len()).find(|i| key == format!("tab {i}")) {
            self.tab = i;
        } else if let Some(i) = ITEMS[self.tab].iter().position(|item| *item == key) {
            self.go_to(i);
        }
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("branches");
    let mut app = App::default();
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
            b"[" => app.tab = (app.tab + TABS.len() - 1) % TABS.len(),
            b"]" => app.tab = (app.tab + 1) % TABS.len(),
            b"\x1b[A" => app.go_to(app.current[app.tab].saturating_sub(1)), // Up
            b"\x1b[B" => app.go_to(app.current[app.tab] + 1),               // Down
            b"" | b"\x03" => break,                                         // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
