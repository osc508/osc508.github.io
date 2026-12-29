# `Client.publish`

```java
public @Nullable TreeError publish(Tree tree)
```

Tells the terminal what's on screen, so that a screen reader can describe it. Call it after every frame you draw.

Give it the whole tree each time. The library works out what's different from the last one, and sends only that. If nothing is different, it sends nothing, so there's no harm in calling it for a frame that changed only colours.

## Parameters

- `tree`: Everything on screen now, as a [`Tree`](tree.md). It isn't kept or changed, so you can build a new one each time.

## Returns

`null` if the tree was sent, or if there was nothing to send. Otherwise, a [`TreeError`](treeerror.md) says why it couldn't be sent. It's returned rather than thrown, because throwing would stop the program only for people whose assistive technology reads the tree.

## Example

```java
draw.run();

if (client.wanted()) {
    Element files = new Element(Role.LISTBOX, "files")
            .label("Files")
            .children(
                    new Element(Role.OPTION, "file:Main.java")
                            .label("Main.java, modified")
                            .selected(true));
    TreeError error = client.publish(new Tree(files).focus("file:Main.java"));
    if (error != null) log.accept(error);
}
```

## When a tree can't be sent

The terminal keeps the last tree that could be sent, so a screen reader goes on describing an older frame. Log the error, because it nearly always means a bug in how the tree is built.

The [`TreeError`](treeerror.md) is one of these:

- `TOO_DEEP`: elements are nested more than 64 levels deep.
- `TOO_MANY_CHILDREN`: one element has more than 2000 children.
- `TOO_MANY_NODES`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `TOO_LARGE`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.

If the `write` function you gave the client throws, that exception isn't caught.

If one of your lists is long enough to reach a limit, include only the items on screen, and use `pos` and `size` to say where they are in the whole list.

## Things to know

- Check [`Client.wanted`](client-wanted.md) first. If nothing is reading trees, you can skip building one.
- Publish once the frame has been written to the terminal, not before, so that the tree describes what's there.
- Keep each element's key the same from one tree to the next. If the keys change, the terminal sees new elements, and a screen reader can lose its place.
- You can call it from any thread.

## See also

[`Client.wanted`](client-wanted.md), [`Client.announce`](client-announce.md), [`Tree`](tree.md), [`Element`](element.md)
