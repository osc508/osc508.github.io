use osc508::{Action, ActionName, Bounds, Client, Element, Priority, Role, Tree};
use std::sync::mpsc::Sender;

pub fn whole(
    read_input: impl Fn() -> Option<Vec<u8>>,
    handle_keys: impl Fn(&[u8]),
    draw: impl Fn(),
    tree: impl Fn() -> Tree,
    act: impl Fn(Action),
    log: impl Fn(osc508::Error),
) {
    // #type.client
    let client = Client::start("myapp");

    while let Some(input) = read_input() {
        if !client.feed(&input) {
            handle_keys(&input);
        }
        for action in client.drain_actions() {
            act(action);
        }

        draw();
        if client.wanted() {
            if let Err(error) = client.publish(&tree()) {
                log(error);
            }
        }
    }
    // #end
}

pub fn new(enable_raw_mode: impl Fn()) -> Client {
    // #new
    enable_raw_mode();
    let client = Client::start("myapp");
    // #end
    client
}

pub fn probe(handle_keys: impl Fn(&[u8])) -> Client {
    // #probe
    let (client, typed) = Client::probe("myapp");
    handle_keys(&typed);
    // #end
    client
}

pub enum Event {
    Redraw,
}

pub fn set_waker(client: &Client, events: Sender<Event>) {
    // #set-waker
    client.set_waker(move || {
        let _ = events.send(Event::Redraw);
    });
    // #end
}

pub fn feed(client: &Client, input: &[u8], handle_keys: impl Fn(&[u8])) {
    // #feed
    if !client.feed(input) {
        handle_keys(input);
    }
    // #end
}

pub fn wanted(client: &Client, tree: impl Fn() -> Tree, log: impl Fn(osc508::Error)) {
    // #wanted
    if client.wanted() {
        if let Err(error) = client.publish(&tree()) {
            log(error);
        }
    }
    // #end
}

pub fn clear(client: &Client, draw_chart: impl Fn()) -> Result<(), osc508::Error> {
    // #clear
    draw_chart();
    client.clear()?;
    // #end
    Ok(())
}

pub fn announce(client: &Client, copy: impl Fn()) -> Result<(), osc508::Error> {
    // #announce
    copy();
    client.announce("Copied to clipboard", Priority::Polite)?;
    // #end
    Ok(())
}

pub fn drain_actions(client: &Client, open: impl Fn(&str), select: impl Fn(&str)) {
    // #drain-actions
    for action in client.drain_actions() {
        match action.name {
            ActionName::Click => open(&action.key),
            ActionName::Focus => select(&action.key),
            _ => {}
        }
    }
    // #end
}

pub fn publish(client: &Client, draw: impl Fn(), log: impl Fn(osc508::Error)) {
    // #publish
    draw();

    if client.wanted() {
        let list = Element {
            role: Role::Listbox,
            label: Some("Files".into()),
            children: vec![Element {
                role: Role::Option,
                label: Some("main.rs, modified".into()),
                selected: Some(true),
                ..Element::new("file:main.rs")
            }],
            ..Element::new("files")
        };
        let tree = Tree {
            root: list,
            focus: "file:main.rs".into(),
            ..Tree::default()
        };
        if let Err(error) = client.publish(&tree) {
            log(error);
        }
    }
    // #end
}

pub fn suspend(client: &Client, editor: &str, path: &str) -> std::io::Result<()> {
    // #suspend
    client.suspend();
    let status = std::process::Command::new(editor).arg(path).status();
    client.resume();
    // #end
    status.map(drop)
}

pub fn resume(client: &Client, open_editor: impl Fn(), enable_raw_mode: impl Fn(), draw: impl Fn()) {
    // #resume
    client.suspend();
    open_editor();
    enable_raw_mode();
    client.resume();
    draw();
    // #end
}

pub fn element() -> Element {
    // #type.element
    let file = Element {
        role: Role::Option,
        label: Some("main.rs, modified".into()),
        selected: Some(true),
        pos: Some(212),
        size: Some(5000),
        actions: vec![ActionName::Focus, ActionName::Click],
        bounds: Some(Bounds { col: 0, row: 4, cols: 80, rows: 1 }),
        ..Element::new("file:main.rs")
    };
    // #end
    file
}
