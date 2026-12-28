use osc508::{Client, Element, Role, Tree};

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
