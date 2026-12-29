:::go typescript python dotnet java ruby
Ends the session for good. Call it before your program exits, while the terminal is still in raw mode.
:::
:::c
Ends the session and frees the client. Call it before your program exits, while the terminal is still in raw mode.
:::

The terminal stops showing your program's tree. Without this, its last messages could end up in the shell as if someone had typed them.

:::python
## Parameters

- `timeout`: How many seconds to wait for the terminal's last messages. 1 if you leave it out. With 0, it doesn't wait.
:::
:::dotnet
## Parameters

- `timeout`: How long to wait for the terminal's last messages. A second if you leave it out. With `TimeSpan.Zero`, it doesn't wait.
:::
:::java
## Parameters

- `timeout`: How long to wait for the terminal's last messages. A second if you leave it out. With `Duration.ZERO`, it doesn't wait.
:::
:::ruby
## Parameters

- `timeout`: How many seconds to wait for the terminal's last messages. 1 if you leave it out. With 0, it doesn't wait.
:::

## Returns

:::go c
Nothing. By the time it returns, the terminal has sent its last messages, or a second has passed.
:::
:::typescript
A promise that resolves once the terminal has sent its last messages, or after a second.
:::
:::python
`True` if the terminal has sent its last messages, or `False` if the time ran out first.
:::
:::dotnet ruby
`true` if the terminal has sent its last messages, or `false` if the time ran out first.
:::
:::java
With a `timeout`, `true` if the terminal has sent its last messages, or `false` if the time ran out first. Without one, nothing.
:::

## Example

@example

## Things to know

:::go
- The terminal's last messages arrive through {feed}, so keep passing input to it from another goroutine until this returns. Otherwise it takes the whole second.
:::
:::typescript
- The terminal's last messages arrive through {feed}, so keep passing input to it until the promise resolves.
:::
:::python
- The terminal's last messages arrive through {feed}, so keep passing input to it from another thread. If your program reads its input on the same thread, pass a `timeout` of 0, and then keep reading input until {drained} is true.
:::
:::dotnet
- The terminal's last messages arrive through {feed}, so keep passing input to it from another thread. If your program reads its input on the same thread, pass `TimeSpan.Zero`, and then keep reading input until {drained} is true.
- `Dispose` does the same, so a `using` declaration closes the client too. It waits for up to a second.
:::
:::java
- The terminal's last messages arrive through {feed}, so keep passing input to it from another thread. If your program reads its input on the same thread, pass `Duration.ZERO`, and then keep reading input until {drained} is true.
- A `try` statement with the client as its resource closes it too. It waits for up to a second.
:::
:::ruby
- The terminal's last messages arrive through {feed}, so keep passing input to it from another thread. If your program reads its input on the same thread, pass a `timeout` of 0, and then keep reading input until {drained} is true.
- Don't call it from a signal handler, because Ruby doesn't allow locks there. Set a flag in the handler, and call this from your main loop.
:::
:::c
- It reads the terminal itself while it waits, and drops what it reads, so make sure that nothing else is reading the terminal's input at the time.
- In an ncurses program, call it before `endwin`.
- Passing `NULL` does nothing. Don't use the client afterwards.
:::
- If your program is only making way for another one, call {suspend} instead.

## See also

{suspend}, {feed}, {start}
