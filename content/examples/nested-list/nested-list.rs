use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

struct Version {
    name: &'static str,
    notes: &'static [Note],
}

/// A note, with the notes under it.
struct Note(&'static str, &'static [Note]);

/// The versions, with the newest one first.
const VERSIONS: [Version; 2] = [
    Version {
        name: "Version 2.1",
        notes: &[
            Note("Search looks inside attachments", &[]),
            Note(
                "Sync is faster",
                &[Note("Only changed notes are sent", &[]), Note("Photos wait for Wi-Fi", &[])],
            ),
            Note("Dark mode follows the system", &[]),
        ],
    },
    Version {
        name: "Version 2.0",
        notes: &[
            Note("Notes can be pinned", &[]),
            Note("Notes can be exported", &[Note("As Markdown", &[]), Note("As PDF", &[])]),
        ],
    },
];

/// An element for text on the screen.
fn part(role: Role, text: &str, col: u16, row: u16) -> Element {
    Element {
        label: Some(text.into()),
        bounds: Some(Bounds { col, row, cols: text.len() as u16, rows: 1 }),
        ..Element::new(role, "")
    }
}

/// Describes a list of notes. The notes under a note are a list inside its item.
fn list(notes: &[Note], col: u16, row: &mut u16) -> Element {
    let items = (1..).zip(notes).map(|(pos, Note(text, more))| {
        let mut children = vec![part(Role::Text, text, col, *row)];
        *row += 1;
        if !more.is_empty() {
            children.push(list(more, col + 2, row));
        }
        Element {
            pos: Some(pos),
            size: Some(notes.len()),
            children,
            ..Element::new(Role::ListItem, *text)
        }
    });
    Element { children: items.collect(), ..Element::new(Role::List, "") }
}

/// Describes the screen to screen readers. Runs after every frame.
fn describe(version: &Version) -> Tree {
    let heading = Element {
        key: version.name.into(),
        level: Some(1),
        ..part(Role::Heading, version.name, 0, 0)
    };
    Tree {
        root: Element {
            label: Some("Release Notes".into()),
            children: vec![heading, list(version.notes, 2, &mut 2)],
            ..Element::new(Role::Region, "notes")
        },
        focus: version.name.into(),
        ..Tree::default()
    }
}

fn draw(version: &Version, client: &Client) -> io::Result<()> {
    print!("\x1b[H\x1b[J\x1b[1m{}\x1b[0m\r\n\r\n", version.name);
    draw_notes(version.notes, "");
    io::stdout().flush()?;
    if client.wanted() {
        let _ = client.publish(&describe(version));
    }
    Ok(())
}

fn draw_notes(notes: &[Note], indent: &str) {
    for Note(text, more) in notes {
        print!("{indent}- {text}\r\n");
        draw_notes(more, &format!("{indent}  "));
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("release-notes");
    let mut current = 0;
    let mut buffer = [0; 4096];
    loop {
        draw(&VERSIONS[current], &client)?;
        let length = io::stdin().read(&mut buffer)?;
        if client.feed(&buffer[..length]) {
            continue; // a message from the terminal
        }
        match &buffer[..length] {
            b"\x1b[C" => current = (current + 1).min(VERSIONS.len() - 1), // Right
            b"\x1b[D" => current = current.saturating_sub(1),             // Left
            b"" | b"\x03" => break,                                       // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
