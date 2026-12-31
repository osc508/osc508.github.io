use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Checked, Client, Element, Priority, Role, Tree};
use std::io::{self, Read, Write};

const BUTTONS: [&str; 3] = ["Done", "Move up", "Move down"];

struct Task {
    name: &'static str,
    done: bool,
}

struct App {
    tasks: Vec<Task>,
    task: usize,   // the current one in the list
    button: usize, // the one in the toolbar that Tab goes to
    in_toolbar: bool,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let toolbar = Element {
            label: Some("Task".into()),
            children: self.describe_buttons(),
            ..Element::new(Role::Toolbar, "toolbar")
        };
        let list = Element {
            label: Some("Tasks".into()),
            children: self.describe_tasks(),
            ..Element::new(Role::Listbox, "tasks")
        };
        let focus = if self.in_toolbar { BUTTONS[self.button] } else { self.tasks[self.task].name };
        Tree {
            root: Element {
                label: Some("To do".into()),
                children: vec![toolbar, list],
                ..Element::new(Role::Group, "root")
            },
            focus: focus.into(),
            ..Tree::default()
        }
    }

    fn describe_buttons(&self) -> Vec<Element> {
        let mut buttons = Vec::new();
        let mut col = 0;
        for label in BUTTONS {
            let enabled = self.is_enabled(label);
            let cols = label.len() as u16 + 4;
            buttons.push(Element {
                label: Some(label.into()),
                pressed: (label == "Done").then_some(self.tasks[self.task].done),
                disabled: !enabled,
                actions: if enabled { vec![ActionName::Click] } else { vec![] },
                bounds: Some(Bounds { col, row: 0, cols, rows: 1 }),
                ..Element::new(Role::Button, label)
            });
            col += cols + 1;
        }
        buttons
    }

    fn describe_tasks(&self) -> Vec<Element> {
        let describe = |(i, task): (usize, &Task)| Element {
            label: Some(task.name.into()),
            selected: Some(i == self.task),
            checked: Some(if task.done { Checked::True } else { Checked::False }),
            pos: Some(i + 1),
            size: Some(self.tasks.len()),
            actions: vec![ActionName::Click],
            bounds: Some(Bounds {
                col: 0,
                row: i as u16 + 2,
                cols: task.name.len() as u16 + 6,
                rows: 1,
            }),
            ..Element::new(Role::Option, task.name)
        };
        self.tasks.iter().enumerate().map(describe).collect()
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J");
        for (i, label) in BUTTONS.iter().enumerate() {
            let colour = if self.is_enabled(label) { "" } else { "\x1b[2m" };
            let highlight = if self.in_toolbar && i == self.button { "\x1b[7m" } else { "" };
            let mark = if *label == "Done" && self.tasks[self.task].done { "*" } else { " " };
            print!("{colour}{highlight}[{mark}{label}{mark}]\x1b[0m ");
        }
        print!("\r\n\r\n");
        for (i, Task { name, done }) in self.tasks.iter().enumerate() {
            let highlight = if !self.in_toolbar && i == self.task { "\x1b[7m" } else { "" };
            let marker = if i == self.task { ">" } else { " " };
            let mark = if *done { "x" } else { " " };
            print!("{highlight}{marker} [{mark}] {name}\x1b[0m\r\n");
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    /// The first task can't move up, and the last one can't move down.
    fn is_enabled(&self, label: &str) -> bool {
        match label {
            "Move up" => self.task > 0,
            "Move down" => self.task < self.tasks.len() - 1,
            _ => true,
        }
    }

    fn press(&mut self, label: &str, client: &Client) {
        if !self.is_enabled(label) {
            return;
        }
        let from = self.task;
        match label {
            "Done" => self.tasks[from].done = !self.tasks[from].done,
            "Move up" => self.task -= 1,
            _ => self.task += 1,
        }
        if self.task != from {
            self.tasks.swap(from, self.task);
            // The focus is still on the button, so nothing else says where the task went.
            let name = self.tasks[self.task].name;
            let place = format!("{name}, {} of {}", self.task + 1, self.tasks.len());
            let _ = client.announce(&place, Priority::Polite);
        }
    }

    fn on_key(&mut self, key: &[u8], client: &Client) {
        match key {
            b"\t" | b"\x1b[Z" => self.in_toolbar = !self.in_toolbar, // Tab and Shift+Tab
            _ if !self.in_toolbar => match key {
                b"\x1b[A" => self.task = self.task.saturating_sub(1), // Up
                b"\x1b[B" => self.task = (self.task + 1).min(self.tasks.len() - 1), // Down
                _ => {}
            },
            b" " | b"\r" => self.press(BUTTONS[self.button], client),
            b"\x1b[D" => self.button = self.button.saturating_sub(1), // Left
            b"\x1b[C" => self.button = (self.button + 1).min(BUTTONS.len() - 1), // Right
            b"\x1b[H" | b"\x1b[1~" => self.button = 0,                // Home
            b"\x1b[F" | b"\x1b[4~" => self.button = BUTTONS.len() - 1, // End
            _ => {}
        }
    }

    fn on_action(&mut self, key: &str, client: &Client) {
        if let Some(i) = self.tasks.iter().position(|task| task.name == key) {
            self.task = i;
            self.in_toolbar = false;
        } else {
            self.press(key, client);
        }
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("tasks");
    let mut app = App {
        tasks: vec![
            Task { name: "Water the plants", done: false },
            Task { name: "Call Sam", done: true },
            Task { name: "Book a train", done: false },
        ],
        task: 0,
        button: 0,
        in_toolbar: false,
    };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            app.on_action(&action.key, &client);
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b"" | b"\x03" => break, // Ctrl+C
            key => app.on_key(key, &client),
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
