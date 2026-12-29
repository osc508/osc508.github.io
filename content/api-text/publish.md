Tells the terminal what's on screen, so that a screen reader can describe it. Call it after every frame you draw.

Give it the whole tree each time. The library works out what's different from the last one, and sends only that. If nothing is different, it sends nothing, so there's no harm in calling it for a frame that changed only colours.

## Parameters

`tree`
: Everything on screen now, as a {type.tree}. It isn't kept or changed, so you can build a new one each time.

## Returns

:::rust
`Ok(())` if the tree was sent, or if there was nothing to send. Otherwise, an {type.error} says why it couldn't be sent.
:::
:::go
`nil` if the tree was sent, or if there was nothing to send. Otherwise, an error says why it couldn't be sent. Use `errors.Is` to compare it with the package's {type.error}.
:::
:::typescript
`undefined` if the tree was sent, or if there was nothing to send. Otherwise, a {type.error} says why it couldn't be sent. It's returned rather than thrown, because throwing would stop the program only for people whose assistive technology reads the tree.
:::
:::python
`None` if the tree was sent, or if there was nothing to send. Otherwise, a {type.error} says why it couldn't be sent. It's returned rather than raised, because raising would stop the program only for people whose assistive technology reads the tree.
:::
:::dotnet java
`null` if the tree was sent, or if there was nothing to send. Otherwise, a {type.error} says why it couldn't be sent. It's returned rather than thrown, because throwing would stop the program only for people whose assistive technology reads the tree.
:::
:::ruby
`nil` if the tree was sent, or if there was nothing to send. Otherwise, a {type.error} says why it couldn't be sent. It's returned rather than raised, because raising would stop the program only for people whose assistive technology reads the tree.
:::
:::c
`OSC508_OK` if the tree was sent, or if there was nothing to send. Otherwise, the {type.error} says why it couldn't be sent, and {strerror} puts that in words.
:::

## Example

@example

## When a tree can't be sent

The terminal keeps the last tree that could be sent, so a screen reader goes on describing an older frame. Log the error, because it nearly always means a bug in how the tree is built.

:::rust
- `TooDeep`: elements are nested more than 64 levels deep.
- `TooManyChildren`: one element has more than 2000 children.
- `TooManyNodes`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `TooLarge`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.
- `Write`: the terminal can't be written to.
:::
:::go
- `ErrNoRoot`: the tree has no root element.
- `ErrTooDeep`: elements are nested more than 64 levels deep.
- `ErrTooManyChildren`: one element has more than 2000 children.
- `ErrTooManyNodes`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `ErrTooLarge`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.

An error from the `io.Writer` you gave {new} is returned as it is.
:::
:::typescript python
The error's `code` is one of these:

- `too-deep`: elements are nested more than 64 levels deep.
- `too-many-children`: one element has more than 2000 children.
- `too-many-nodes`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `too-large`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.
:::
:::typescript
If the `write` function you gave the client throws, that error isn't caught.
:::
:::python
If the `write` function you gave the client raises an exception, it isn't caught.
:::
:::dotnet
The error's `Code` is one of these:

- `TooDeep`: elements are nested more than 64 levels deep.
- `TooManyChildren`: one element has more than 2000 children.
- `TooManyNodes`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `TooLarge`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.

If the `write` function you gave the client throws, that exception isn't caught.
:::
:::java
The {type.error} is one of these:

- `TOO_DEEP`: elements are nested more than 64 levels deep.
- `TOO_MANY_CHILDREN`: one element has more than 2000 children.
- `TOO_MANY_NODES`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `TOO_LARGE`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.

If the `write` function you gave the client throws, that exception isn't caught.
:::
:::ruby
The error's `code` is one of these:

- `:too_deep`: elements are nested more than 64 levels deep.
- `:too_many_children`: one element has more than 2000 children.
- `:too_many_nodes`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `:too_large`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.

If writing to the `output` you gave the client raises an exception, it isn't caught.
:::
:::c
- `OSC508_ERR_NO_ROOT`: the tree has no elements.
- `OSC508_ERR_TOO_DEEP`: elements are nested more than 64 levels deep.
- `OSC508_ERR_TOO_MANY_CHILDREN`: one element has more than 2000 children.
- `OSC508_ERR_TOO_MANY_NODES`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `OSC508_ERR_TOO_LARGE`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.
- `OSC508_ERR_MEMORY`: there was no memory for the tree or the update.
- `OSC508_ERR_WRITE`: the terminal can't be written to. `errno` says why.
:::

If one of your lists is long enough to reach a limit, include only the items on screen, and use `pos` and `size` to say where they are in the whole list.

## Things to know

- Check {wanted} first. If nothing is reading trees, you can skip building one.
- Publish once the frame has been written to the terminal, not before, so that the tree describes what's there.
- Keep each element's key the same from one tree to the next. If the keys change, the terminal sees new elements, and a screen reader can lose its place.
:::go
- You can call it from any goroutine. If the terminal is slow to read, it waits, as drawing does.
:::
:::python dotnet java ruby
- You can call it from any thread.
:::
:::c
- The text in the tree isn't copied, so it has to last until this returns. {text} makes text that lasts as long as the tree.
- The tree is still yours afterwards. Free it with {tree-free}.
:::

## See also

{wanted}, {announce}, {type.tree}, {type.element}
