# `Client.publish`

```python
def publish(self, tree: Tree) -> TreeError | None
```

Tells the terminal what's on screen, so that a screen reader can describe it. Call it after every frame you draw.

Give it the whole tree each time. The library works out what's different from the last one, and sends only that. If nothing is different, it sends nothing, so there's no harm in calling it for a frame that changed only colours.

## Parameters

- `tree`: Everything on screen now, as a [`Tree`](tree.md). It isn't kept or changed, so you can build a new one each time.

## Returns

`None` if the tree was sent, or if there was nothing to send. Otherwise, a [`TreeError`](treeerror.md) says why it couldn't be sent. It's returned rather than raised, because raising would stop the program only for people whose assistive technology reads the tree.

## Example

```python
draw()

if client.wanted:
    files = Element(
        "listbox",
        key="files",
        label="Files",
        children=[
            Element("option", key="file:main.py", label="main.py, modified", selected=True),
        ],
    )
    error = client.publish(Tree(files, focus="file:main.py"))
    if error:
        log(error)
```

## When a tree can't be sent

The terminal keeps the last tree that could be sent, so a screen reader goes on describing an older frame. Log the error, because it nearly always means a bug in how the tree is built.

The error's `code` is one of these:

- `too-deep`: elements are nested more than 64 levels deep.
- `too-many-children`: one element has more than 2000 children.
- `too-many-nodes`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `too-large`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.
If the `write` function you gave the client raises an exception, it isn't caught.

If one of your lists is long enough to reach a limit, include only the items on screen, and use `pos` and `size` to say where they are in the whole list.

## Things to know

- Check [`Client.wanted`](client-wanted.md) first. If nothing is reading trees, you can skip building one.
- Publish once the frame has been written to the terminal, not before, so that the tree describes what's there.
- Keep each element's key the same from one tree to the next. If the keys change, the terminal sees new elements, and a screen reader can lose its place.
- You can call it from any thread.

## See also

[`Client.wanted`](client-wanted.md), [`Client.announce`](client-announce.md), [`Tree`](tree.md), [`Element`](element.md)
