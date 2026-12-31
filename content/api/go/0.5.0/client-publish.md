# `Client.Publish`

```go
func (c *Client) Publish(tree Tree) error
```

Tells the terminal what's on screen, so that a screen reader can describe it. Call it after every frame you draw.

Give it the whole tree each time. The library works out what's different from the last one, and sends only that. If nothing is different, it sends nothing, so there's no harm in calling it for a frame that changed only colours.

## Parameters

- `tree`: Everything on screen now, as a [`Tree`](tree.md). It isn't kept or changed, so you can build a new one each time.

## Returns

`nil` if the tree was sent, or if there was nothing to send. Otherwise, an error says why it couldn't be sent. Use `errors.Is` to compare it with the package's [`Errors`](errors.md).

## Example

```go
draw()

if client.Wanted() {
	err := client.Publish(osc508.Tree{
		Root: &osc508.Element{
			Key: "files", Role: osc508.RoleListbox, Label: "Files",
			Children: []*osc508.Element{{
				Key: "file:main.go", Role: osc508.RoleOption,
				Label: "main.go, modified", Selected: osc508.True,
			}},
		},
		Focus: "file:main.go",
	})
	if err != nil {
		logError(err)
	}
}
```

## When a tree can't be sent

The terminal keeps the last tree that could be sent, so a screen reader goes on describing an older frame. Log the error, because it nearly always means a bug in how the tree is built.

- `ErrNoRoot`: the tree has no root element.
- `ErrTooDeep`: elements are nested more than 64 levels deep.
- `ErrTooManyChildren`: one element has more than 2000 children.
- `ErrTooManyNodes`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `ErrTooLarge`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.

An error from the `io.Writer` you gave [`New`](new.md) is returned as it is.

If one of your lists is long enough to reach a limit, include only the items on screen, and use `pos` and `size` to say where they are in the whole list.

## Things to know

- Check [`Client.Wanted`](client-wanted.md) first. If nothing is reading trees, you can skip building one.
- Publish once the frame has been written to the terminal, not before, so that the tree describes what's there.
- Keep each element's key the same from one tree to the next. If the keys change, the terminal sees new elements, and a screen reader can lose its place.
- You can call it from any goroutine. If the terminal is slow to read, it waits, as drawing does.

## See also

[`Client.Wanted`](client-wanted.md), [`Client.Announce`](client-announce.md), [`Tree`](tree.md), [`Element`](element.md)
