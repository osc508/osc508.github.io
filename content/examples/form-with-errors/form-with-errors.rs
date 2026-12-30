use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionKind, ActionName, Bounds, Checked, Client, Element, Role, Selection, Tree};
use std::io::{self, Read, Write};

const LEFT: usize = 22; // where the fields start
const WIDTH: usize = 30; // of a field

struct Field {
    key: &'static str,
    row: usize,
    error: &'static str,
    value: String,
    invalid: bool,
}

impl Field {
    fn new(key: &'static str, row: usize, error: &'static str) -> Self {
        Field { key, row, error, value: String::new(), invalid: false }
    }
}

struct App {
    server: Field,
    password: Field,
    proxy: Field,
    use_proxy: bool,
    /// The key of a field, the check box or the button.
    focus: String,
    /// Where the caret is in the field with the focus.
    caret: usize,
    status: String,
}

impl App {
    fn new() -> Self {
        App {
            server: Field::new("server", 0, "Enter a server"),
            password: Field::new("password", 2, "Enter a password"),
            proxy: Field::new("proxy", 4, "Enter a proxy server"),
            use_proxy: false,
            focus: "server".into(),
            caret: 0,
            status: String::new(),
        }
    }

    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let row = self.proxy.row as u16;
        let children = vec![
            Element {
                label: Some("Server".into()),
                required: true,
                ..self.text_field(&self.server)
            },
            Element {
                label: Some("Password".into()),
                required: true,
                secret: true,
                // A password never leaves the program.
                value: None,
                selection: None,
                ..self.text_field(&self.password)
            },
            Element {
                label: Some("Proxy server".into()),
                checked: Some(if self.use_proxy { Checked::True } else { Checked::False }),
                actions: vec![ActionName::Click],
                bounds: Some(Bounds { col: 0, row, cols: 16, rows: 1 }),
                ..Element::new(Role::Checkbox, "use-proxy")
            },
            Element {
                labelled_by: vec!["use-proxy".into()],
                disabled: !self.use_proxy,
                ..self.text_field(&self.proxy)
            },
            Element {
                label: Some("Connect".into()),
                actions: vec![ActionName::Click],
                bounds: Some(Bounds { col: LEFT as u16, row: 6, cols: 11, rows: 1 }),
                ..Element::new(Role::Button, "connect")
            },
            Element { value: Some(self.status.clone()), ..Element::new(Role::Status, "status") },
        ];
        Tree {
            root: Element {
                label: Some("New connection".into()),
                children,
                ..Element::new(Role::Group, "root")
            },
            focus: self.focus.clone(),
            ..Tree::default()
        }
    }

    fn text_field(&self, field: &Field) -> Element {
        let caret = Selection { anchor: self.caret, focus: self.caret };
        let row = field.row as u16;
        Element {
            value: Some(field.value.clone()),
            selection: (self.focus == field.key).then_some(caret),
            invalid: field.invalid,
            description: field.invalid.then(|| field.error.into()),
            actions: if self.enabled(field.key) { vec![ActionName::Focus] } else { vec![] },
            bounds: Some(Bounds { col: LEFT as u16, row, cols: WIDTH as u16, rows: 1 }),
            ..Element::new(Role::Textbox, field.key)
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[?25l\x1b[H\x1b[J");
        draw_at(0, self.server.row, "Server (required):");
        draw_at(0, self.password.row, "Password (required):");
        let style = if self.focus == "use-proxy" { "\x1b[7m" } else { "" };
        let mark = if self.use_proxy { "x" } else { " " };
        draw_at(0, self.proxy.row, &format!("{style}[{mark}] Proxy server\x1b[0m"));
        let fields = [&self.server, &self.password, &self.proxy];
        for field in fields {
            let mut text = field.value.clone();
            if field.key == "password" {
                text = "*".repeat(text.len());
            }
            let style = if self.enabled(field.key) { "\x1b[4m" } else { "\x1b[2;4m" };
            draw_at(LEFT, field.row, &format!("{style}{text:<WIDTH$}\x1b[0m"));
            if field.invalid {
                draw_at(LEFT, field.row + 1, field.error);
            }
        }
        let style = if self.focus == "connect" { "\x1b[7m" } else { "" };
        draw_at(LEFT, 6, &format!("{style}[ Connect ]\x1b[0m"));
        draw_at(LEFT, 8, &self.status);
        if let Some(field) = fields.iter().find(|field| field.key == self.focus) {
            draw_at(LEFT + self.caret, field.row, "\x1b[?25h"); // shows the cursor
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn enabled(&self, key: &str) -> bool {
        key != "proxy" || self.use_proxy
    }

    /// The field with the focus, unless it's on the check box or the button.
    fn focused(&mut self) -> Option<&mut Field> {
        let fields = [&mut self.server, &mut self.password, &mut self.proxy];
        fields.into_iter().find(|field| field.key == self.focus)
    }

    fn move_to(&mut self, key: &str) {
        self.focus = key.into();
        self.caret = self.focused().map_or(0, |field| field.value.len());
    }

    /// Moves to the next or the previous control, and skips a disabled one.
    fn step(&mut self, step: isize) {
        let mut keys = vec!["server", "password", "use-proxy", "proxy", "connect"];
        keys.retain(|key| self.enabled(key));
        let current = keys.iter().position(|key| *key == self.focus).unwrap_or(0);
        let next = (current as isize + step).rem_euclid(keys.len() as isize);
        self.move_to(keys[next as usize]);
    }

    fn edit(&mut self, text: String, caret: usize) {
        if text.len() >= WIDTH {
            return;
        }
        if let Some(field) = self.focused() {
            field.value = text;
            field.invalid = false;
        }
        self.caret = caret;
        self.status.clear();
    }

    /// Presses the check box or the button.
    fn click(&mut self) {
        if self.focus == "connect" {
            self.connect();
        } else {
            self.use_proxy = !self.use_proxy;
            self.proxy.invalid = false;
            self.status.clear();
        }
    }

    fn connect(&mut self) {
        let mut invalid = Vec::new();
        let use_proxy = self.use_proxy;
        for field in [&mut self.server, &mut self.password, &mut self.proxy] {
            field.invalid = field.value.is_empty() && (field.key != "proxy" || use_proxy);
            if field.invalid {
                invalid.push(field.key);
            }
        }
        if let Some(first) = invalid.first() {
            self.status = format!("Not connected: {} to fix", invalid.len());
            self.move_to(first);
        } else {
            // A real program would connect to the server.
            self.status = format!("Connected to {}", self.server.value);
        }
    }

    fn press(&mut self, key: &str) {
        let value = self.focused().map(|field| field.value.clone());
        match (key, value) {
            ("\t", _) => self.step(1),
            // Shift+Tab
            ("\x1b[Z", _) => self.step(-1),
            // Space and Enter
            (" " | "\r", None) => self.click(),
            (_, None) => {}
            // Enter
            ("\r", _) => self.connect(),
            (_, Some(value)) => self.type_in(value, key),
        }
    }

    /// Handles a key in a field.
    fn type_in(&mut self, mut value: String, key: &str) {
        match key {
            // Left and Right
            "\x1b[D" => self.caret = self.caret.saturating_sub(1),
            "\x1b[C" => self.caret = (self.caret + 1).min(value.len()),
            // Backspace
            "\x7f" if self.caret > 0 => {
                value.remove(self.caret - 1);
                self.edit(value, self.caret - 1);
            }
            _ => {
                if let [character @ b' '..=b'~'] = key.as_bytes() {
                    value.insert(self.caret, char::from(*character));
                    self.edit(value, self.caret + 1);
                }
            }
        }
    }
}

fn draw_at(col: usize, row: usize, text: &str) {
    print!("\x1b[{};{}H{text}", row + 1, col + 1);
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h"); // the alternate screen
    io::stdout().flush()?;
    let client = Client::start("connect");
    let mut app = App::new();
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            app.move_to(&action.key);
            if action.kind == ActionKind::Click {
                app.click();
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
