Ends the session for a while, so that another program can use the terminal. Call it before you open an editor or a pager, and before your program stops itself, as with Ctrl+Z.

The terminal stops showing your program's tree. Without this, a screen reader could go on describing your program while the editor is open, and the terminal's messages could end up in the editor as if someone had typed them.

:::python
## Parameters

`timeout`
: How many seconds to wait for the terminal's last messages. 1 if you leave it out. With 0, it doesn't wait.
:::
:::dotnet
## Parameters

`timeout`
: How long to wait for the terminal's last messages. A second if you leave it out. With `TimeSpan.Zero`, it doesn't wait.
:::
:::java
## Parameters

`timeout`
: How long to wait for the terminal's last messages. A second if you leave it out. With `Duration.ZERO`, it doesn't wait.
:::
:::ruby
## Parameters

`timeout`
: How many seconds to wait for the terminal's last messages. 1 if you leave it out. With 0, it doesn't wait.
:::

## Returns

:::rust go c
Nothing. By the time it returns, the terminal has sent its last messages, or a second has passed.
:::
:::typescript
A promise that resolves once the terminal has sent its last messages, or after a second.
:::
:::python
`True` if the terminal has sent its last messages, or `False` if the time ran out first.
:::
:::dotnet java ruby
`true` if the terminal has sent its last messages, or `false` if the time ran out first.
:::

## Example

@example

## Waiting for the terminal

The terminal may have sent messages that your program hasn't read yet. They have to be read before the other program starts, so this waits for them. It's usually instant.

:::rust c
It reads the terminal itself while it waits, and drops what it reads, so make sure that nothing else is reading the terminal's input at the time.
:::
:::go
The messages still arrive through {feed}, so keep passing input to it from another goroutine. If only the goroutine that's waiting calls it, this takes the whole second.
:::
:::typescript
The messages still arrive through {feed}, so keep passing input to it until the promise resolves, and only then start the other program.
:::
:::python
The messages still arrive through {feed}, so keep passing input to it from another thread. If your program reads its input on the same thread, pass a `timeout` of 0, and then keep reading input until {drained} is true.
:::
:::dotnet
The messages still arrive through {feed}, so keep passing input to it from another thread. If your program reads its input on the same thread, pass `TimeSpan.Zero`, and then keep reading input until {drained} is true.
:::
:::java
The messages still arrive through {feed}, so keep passing input to it from another thread. If your program reads its input on the same thread, pass `Duration.ZERO`, and then keep reading input until {drained} is true.
:::
:::ruby
The messages still arrive through {feed}, so keep passing input to it from another thread. If your program reads its input on the same thread, pass a `timeout` of 0, and then keep reading input until {drained} is true.
:::

## Things to know

- Call it while the terminal is still in raw mode. Otherwise the terminal's last messages can show up on the screen.
:::c
- In an ncurses program, that means before `endwin`.
:::
- Call {resume} when your program has the terminal back. The terminal then asks for a tree if anything still wants one.
- Until then, {wanted} is false and {publish} does nothing.
:::rust
- Before your program exits, let the client be dropped, which does the same cleanup. `std::process::exit` doesn't drop anything, so call this first.
:::
:::go typescript python dotnet java ruby c
- Before your program exits, call {close} instead.
:::

## See also

{resume}, {close}, {feed}
