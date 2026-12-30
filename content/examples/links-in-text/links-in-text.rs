use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{ActionName, Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

/// A link, with the text before and after it and the page that it opens.
struct Paragraph {
    before: &'static str,
    link: &'static str,
    after: &'static str,
    opens: &'static str,
}

fn paragraphs(page: &str) -> Vec<Paragraph> {
    match page {
        "Working Offline" => vec![Paragraph {
            before: "Once you're online, ",
            link: "sync your notes",
            after: " to send your changes.",
            opens: "Syncing Notes",
        }],
        "Choosing A Version" => vec![Paragraph {
            before: "Both versions stay until you ",
            link: "sync your notes",
            after: " again.",
            opens: "Syncing Notes",
        }],
        _ => vec![
            Paragraph {
                before: "Notes sync every hour, and you can ",
                link: "work offline",
                after: " in between.",
                opens: "Working Offline",
            },
            Paragraph {
                before: "If two devices changed a note, ",
                link: "choose a version",
                after: " to keep.",
                opens: "Choosing A Version",
            },
        ],
    }
}

/// An element for text on the screen.
fn part(role: Role, text: &str, col: usize, row: u16) -> Element {
    Element {
        label: Some(text.into()),
        bounds: Some(Bounds { col: col as u16, row, cols: text.len() as u16, rows: 1 }),
        ..Element::new(role, text)
    }
}

struct App {
    page: &'static str,
    focus: usize, // 0 is the heading, 1 is the first link
}

impl App {
    /// Describes the screen to screen readers. Runs after every frame.
    fn describe(&self) -> Tree {
        let links = paragraphs(self.page);
        let mut children = vec![Element { level: Some(1), ..part(Role::Heading, self.page, 0, 0) }];
        for (row, Paragraph { before, link, after, .. }) in (2..).zip(&links) {
            children.push(Element {
                children: vec![
                    part(Role::Text, before, 0, row),
                    Element {
                        actions: vec![ActionName::Click],
                        ..part(Role::Link, link, before.len(), row)
                    },
                    part(Role::Text, after, before.len() + link.len(), row),
                ],
                ..Element::new(Role::Paragraph, format!("row {row}"))
            });
        }
        Tree {
            root: Element {
                label: Some("Help".into()),
                children,
                ..Element::new(Role::Region, "help")
            },
            focus: if self.focus == 0 { self.page } else { links[self.focus - 1].link }.into(),
            ..Tree::default()
        }
    }

    fn draw(&self, client: &Client) -> io::Result<()> {
        print!("\x1b[H\x1b[J\x1b[1m{}\x1b[0m\r\n\r\n", self.page);
        for (i, Paragraph { before, link, after, .. }) in (1..).zip(paragraphs(self.page)) {
            let style = if i == self.focus { "\x1b[7m" } else { "\x1b[4m" };
            print!("{before}{style}{link}\x1b[0m{after}\r\n");
        }
        io::stdout().flush()?;
        if client.wanted() {
            let _ = client.publish(&self.describe());
        }
        Ok(())
    }

    /// Opens the page that a link is for, and moves to its heading.
    fn follow(&mut self, name: &str) {
        if let Some(paragraph) = paragraphs(self.page).iter().find(|p| p.link == name) {
            self.page = paragraph.opens;
            self.focus = 0;
        }
    }
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("help");
    let mut app = App { page: "Syncing Notes", focus: 0 };
    let mut buffer = [0; 4096];
    loop {
        app.draw(&client)?;
        let length = io::stdin().read(&mut buffer)?;
        let is_message = client.feed(&buffer[..length]);
        for action in client.drain_actions() {
            app.follow(&action.key);
        }
        if is_message {
            continue;
        }
        let links = paragraphs(app.page);
        match &buffer[..length] {
            b"\r" if app.focus > 0 => app.follow(links[app.focus - 1].link),
            b"\t" => app.focus = app.focus % links.len() + 1,
            b"\x1b[Z" if app.focus > 1 => app.focus -= 1, // Shift+Tab
            b"\x1b[Z" => app.focus = links.len(),
            b"" | b"\x03" => break, // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
