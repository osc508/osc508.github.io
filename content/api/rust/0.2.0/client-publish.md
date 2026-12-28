# `Client::publish`

```rust
pub fn publish(&self, tree: &Tree) -> Result<(), Error>
```

Tells the terminal what's on screen, so that a screen reader can describe it. Call it after every frame you draw.

Give it the whole tree each time. The library works out what's different from the last one, and sends only that. If nothing is different, it sends nothing, so there's no harm in calling it for a frame that changed only colours.

## Parameters

- `tree`: Everything on screen now, as a [`Tree`](tree.md). It isn't kept or changed, so you can build a new one each time.

## Returns

`Ok(())` if the tree was sent, or if there was nothing to send. Otherwise, an [`Error`](error.md) says why it couldn't be sent.

## Example

```rust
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
```

## When a tree can't be sent

The terminal keeps the last tree that could be sent, so a screen reader goes on describing an older frame. Log the error, because it nearly always means a bug in how the tree is built.

- `TooDeep`: elements are nested more than 64 levels deep.
- `TooManyChildren`: one element has more than 2000 children.
- `TooManyNodes`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `TooLarge`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.
- `Write`: the terminal can't be written to.

If one of your lists is long enough to reach a limit, include only the items on screen, and use `pos` and `size` to say where they are in the whole list.

## Things to know

- Check [`Client::wanted`](client-wanted.md) first. If nothing is reading trees, you can skip building one.
- Publish once the frame has been written to the terminal, not before, so that the tree describes what's there.
- Keep each element's key the same from one tree to the next. If the keys change, the terminal sees new elements, and a screen reader can lose its place.

## See also

[`Client::wanted`](client-wanted.md), [`Client::announce`](client-announce.md), [`Tree`](tree.md), [`Element`](element.md)
