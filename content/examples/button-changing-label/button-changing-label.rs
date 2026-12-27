use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

/// Describes the screen to screen readers. Runs after every frame.
fn describe(playing: bool) -> Tree {
    let button = Element {
        role: Role::Button,
        label: Some(label(playing).into()),
        actions: vec![ActionName::Click],
        bounds: Some(Bounds { col: 0, row: 0, cols: label(playing).len() as u16 + 4, rows: 1 }),
        ..Element::new("play") // stays the same when the label changes
    };
    Tree {
        root: Element {
            role: Role::Group,
            label: Some("Player".into()),
            children: vec![button],
            ..Element::new("root")
        },
        focus: "play".into(),
        ..Tree::default()
    }
}

fn label(playing: bool) -> &'static str {
    if playing { "Pause" } else { "Play" }
}

fn draw(playing: bool, client: &Client) -> io::Result<()> {
    print!("\x1b[H\x1b[J\x1b[7m[ {} ]\x1b[0m\x1b[1;3H", label(playing));
    io::stdout().flush()?;
    if client.wanted() {
        let _ = client.publish(&describe(playing));
    }
    Ok(())
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h"); // the alternate screen
    io::stdout().flush()?;
    let client = Client::start("player");
    let mut playing = false;
    let mut buffer = [0; 4096];
    loop {
        draw(playing, &client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for _ in client.drain_actions() {
            playing = !playing;
        }
        if is_message {
            continue;
        }
        match &buffer[..length] {
            b" " | b"\r" => playing = !playing, // Space and Enter
            b"" | b"\x03" => break,             // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
