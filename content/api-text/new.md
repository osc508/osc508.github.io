:::rust
Makes a client and asks the terminal whether it supports OSC 508. It doesn't wait for the answer, which arrives through {feed}.

Call it once the terminal is in raw mode. Otherwise the answer can show up on the screen as if someone had typed it.
:::
:::go typescript python dotnet java ruby c
Makes a client. It doesn't write anything to the terminal until you call {start}.
:::

## Parameters

:::rust
- `name`: Your program's name, as people should hear it.
:::
:::go
- `out`: Where to write to the terminal, such as `os.Stdout`. If other goroutines write to the terminal too, use a writer with a lock, so that nothing lands in the middle of one of the client's writes.
- `options`: Your program's name, and what to call when the terminal wants something. Only `Name` is needed. See {type.options}.
:::
:::typescript
- `options`: Your program's name, how to write to the terminal, and what to call when the terminal wants something. Only `name` and `write` are needed. See {type.options}.
:::
:::python
- `name`: Your program's name, as people should hear it.
- `write`: Writes text to the terminal straight away. Nothing else can be written in the middle of one call's text, but other output can go between calls.
- `on_demand`: Called when the terminal starts wanting trees, or needs a whole one again. Draw a frame, and publish its tree.
- `on_action`: Called with an {type.action} when someone uses a screen reader, or another tool, to act on an element. If you leave it out, the terminal is told that your program doesn't take actions.
- `text_actions`: Whether your program can take actions that carry text, such as filling in a field. Only set it if OSC sequences in your program's input reach {feed}, and your own key handling doesn't take them for typing.
:::
:::dotnet
- `name`: Your program's name, as people should hear it.
- `write`: Writes text to the terminal straight away, such as `Console.Write`. Nothing else can be written in the middle of one call's text, but other output can go between calls.
:::
:::java
- `name`: Your program's name, as people should hear it.
- `write`: Writes text to the terminal straight away, so flush `System.out` after printing to it. Nothing else can be written in the middle of one call's text, but other output can go between calls.
:::
:::ruby
- `name`: Your program's name, as people should hear it.
- `output`: The terminal, or anything else with a `write` method. `$stdout` if you leave it out. Nothing else can be written in the middle of one call's text, but other output can go between calls. If it has a `flush` method, that's called after each message.
- `on_demand`: Called when the terminal starts wanting trees, or needs a whole one again. Draw a frame, and publish its tree.
- `on_action`: Called with an {type.action} when someone uses a screen reader, or another tool, to act on an element. If you leave it out, the terminal is told that your program doesn't take actions.
- `text_actions`: Whether your program can take actions that carry text, such as filling in a field. Only set it if OSC sequences in your program's input reach {feed}, and your own key handling doesn't take them for typing. Leave it off with the tty-reader gem, which splits them.
:::
:::c
- `in`: The file descriptor to read the terminal from. Only {suspend} and {close} read it. Everything else has to come through {feed}.
- `out`: The file descriptor to write to the terminal with.
- `options`: Your program's name, and what to call when the terminal wants something. Only `name` is needed, so set the rest to 0. The options are copied, but what `user` points to isn't. See {type.options}.
:::

:::rust c
## Returns
:::

:::rust
A client that's ready to use. If there's no terminal, it does nothing, and {supported} is `Some(false)`.
:::
:::c
A client, which {close} frees. `NULL` if there was no memory for it.
:::

## Example

@example

## Things to know

:::rust
- It finds the terminal itself, so it works when your program's output goes to a file or a pipe.
- It tells the terminal that your program takes actions that carry text, such as filling in a field. Those arrive as OSC sequences, so make sure that your key handling doesn't take them for typing.
- If your program can't pass on its input, use {probe} instead.
:::
:::go typescript python dotnet java ruby c
- Callbacks run while {feed} is running. If your program has an event loop, have them add to it instead of drawing right away.
:::
:::dotnet java
- Set the callbacks before you call {start}. They're described on the page for {type.client}.
:::
:::go typescript python dotnet java ruby c
- Without a callback for actions, screen reader users can read your program's interface but can't act on it through the tree.
:::

## See also

{start}, {feed}, {publish}, {type.options}
