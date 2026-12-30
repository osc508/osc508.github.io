use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionKind, ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const SLIDERS: [&str; 3] = ["Master", "Music", "Effects"];
const STEP: i32 = 5;
const WIDTH: u16 = 35;

struct App {
    volume: [i32; 3],
    focus: usize,
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let sliders = SLIDERS
            .iter()
            .enumerate()
            .map(|(i, name)| Element {
                label: Some((*name).into()), // without the number
                num: Some(self.volume[i].into()),
                min: Some(0.0),
                max: Some(100.0),
                step: Some(STEP.into()),
                actions: vec![ActionName::Increment, ActionName::Decrement],
                bounds: Some(Bounds {
                    col: 0,
                    row: i as u16 + 1,
                    cols: WIDTH,
                    rows: 1,
                }),
                ..Element::new(Role::Slider, *name)
            })
            .collect();
        Tree {
            root: Element {
                label: Some("Volume".into()),
                children: sliders,
                ..Element::new(Role::Group, "mixer")
            },
            focus: SLIDERS[self.focus].into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[JVolume\r\n");
        for (i, name) in SLIDERS.iter().enumerate() {
            let style = if i == self.focus { "\x1b[7m" } else { "" };
            let volume = self.volume[i];
            let filled = (volume / STEP) as usize;
            let bar = "=".repeat(filled) + "O" + &"-".repeat(20 - filled);
            print!("{style}{name:9}{bar} {volume:3}%\x1b[0m\r\n");
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    fn change(&mut self, i: usize, number: i32) {
        self.volume[i] = number.clamp(0, 100);
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("mixer");
    let mut app = App {
        volume: [80, 50, 65],
        focus: 0,
    };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            if let Some(i) = SLIDERS.iter().position(|name| *name == action.key) {
                let step = if action.kind == ActionKind::Increment {
                    STEP
                } else {
                    -STEP
                };
                app.change(i, app.volume[i] + step);
            }
        }
        if is_message {
            continue;
        }
        let (i, volume) = (app.focus, app.volume[app.focus]);
        match &buffer[..length] {
            b"\x1b[C" | b"\x1b[A" => app.change(i, volume + STEP), // Right and Up
            b"\x1b[D" | b"\x1b[B" => app.change(i, volume - STEP), // Left and Down
            b"\x1b[H" | b"\x1b[1~" => app.change(i, 0),            // Home
            b"\x1b[F" | b"\x1b[4~" => app.change(i, 100),          // End
            b"\t" => app.focus = (app.focus + 1) % SLIDERS.len(),
            b"\x1b[Z" => app.focus = (app.focus + SLIDERS.len() - 1) % SLIDERS.len(), // Shift+Tab
            b"" | b"\x03" => break,                                                   // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
