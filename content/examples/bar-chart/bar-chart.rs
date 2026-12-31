use crossterm::terminal::{disable_raw_mode, enable_raw_mode};
use osc508::{Bounds, Client, Element, Role, Tree};
use std::io::{self, Read, Write};

const DAYS: [(&str, u16); 7] = [
    ("Monday", 40),
    ("Tuesday", 62),
    ("Wednesday", 55),
    ("Thursday", 84),
    ("Friday", 71),
    ("Saturday", 23),
    ("Sunday", 12),
];
const SUMMARY: &str = "Most on Thursday, 84. Fewest on Sunday, 12.";
const TREND: &str = "Response time, down from 180 to 95 ms over the week";
const WIDTH: u16 = 30;

/// Everything that the user can move to: the summary, the bars and the small chart below.
fn stops() -> Vec<&'static str> {
    let bars = DAYS.iter().map(|(day, _)| *day);
    ["summary"].into_iter().chain(bars).chain(["trend"]).collect()
}

/// Describes the screen to screen readers. Runs after every frame.
fn describe(focus: usize) -> Tree {
    let rows = DAYS.len() as u16;
    let bar = |(i, (day, visitors)): (usize, &(&str, u16))| Element {
        label: Some(format!("{day}, {visitors}")),
        pos: Some(i + 1),
        size: Some(DAYS.len()),
        bounds: Some(Bounds { col: 0, row: i as u16 + 2, cols: WIDTH, rows: 1 }),
        ..Element::new(Role::ListItem, *day)
    };
    let bars = Element {
        children: DAYS.iter().enumerate().map(bar).collect(),
        ..Element::new(Role::List, "bars")
    };
    let summary = Element {
        label: Some(SUMMARY.into()),
        bounds: Some(Bounds { col: 0, row: 1, cols: SUMMARY.len() as u16, rows: 1 }),
        ..Element::new(Role::Text, "summary")
    };
    let chart = Element {
        label: Some("Visitors this week".into()),
        bounds: Some(Bounds { col: 0, row: 0, cols: SUMMARY.len() as u16, rows: rows + 2 }),
        children: vec![summary, bars],
        ..Element::new(Role::Figure, "chart")
    };
    let trend = Element {
        label: Some(TREND.into()),
        bounds: Some(Bounds { col: 0, row: rows + 3, cols: WIDTH, rows: 1 }),
        ..Element::new(Role::Image, "trend")
    };
    Tree {
        root: Element {
            label: Some("Website statistics".into()),
            children: vec![chart, trend],
            ..Element::new(Role::Region, "root")
        },
        focus: stops()[focus].into(),
        ..Tree::default()
    }
}

fn draw(focus: usize, client: &Client) -> io::Result<()> {
    let line = |key: &str, text: &str| {
        if key == stops()[focus] {
            print!("\x1b[7m{text}\x1b[0m\r\n");
        } else {
            print!("{text}\r\n");
        }
    };
    print!("\x1b[H\x1b[JVisitors this week\r\n");
    line("summary", SUMMARY);
    for (day, visitors) in DAYS {
        let bar = "#".repeat((visitors / 4).into());
        line(day, &format!("{}  {bar:22}{visitors:3}", &day[..3]));
    }
    print!("\r\n");
    line("trend", "Response time  █▇▇▅▄▂▂  95 ms");
    io::stdout().flush()?;
    if client.wanted() {
        let _ = client.publish(&describe(focus));
    }
    Ok(())
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    print!("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
    io::stdout().flush()?;
    let client = Client::start("statistics");
    let last = stops().len() - 1;
    let mut focus = 0;
    let mut buffer = [0; 4096];
    loop {
        draw(focus, &client)?;
        let length = io::stdin().read(&mut buffer)?;
        if client.feed(&buffer[..length]) {
            continue; // a message from the terminal
        }
        match &buffer[..length] {
            b"\x1b[A" => focus = focus.saturating_sub(1), // Up
            b"\x1b[B" => focus = last.min(focus + 1),     // Down
            b"\x1b[H" => focus = 0,                       // Home
            b"\x1b[F" => focus = last,                    // End
            b"" | b"\x03" => break,                       // Ctrl+C
            _ => {}
        }
    }
    drop(client); // ends the session, while the terminal is still in raw mode
    print!("\x1b[?25h\x1b[?1049l");
    io::stdout().flush()?;
    disable_raw_mode()
}
