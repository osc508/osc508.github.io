Starts the session again after {suspend}. Call it once your program has the terminal back and has put it in raw mode.

The terminal has forgotten your program's tree by then. If something still wants one, it asks again through {feed}, and the next {publish} sends the whole tree.

## Example

@example

## Things to know

- If the client isn't suspended, it does nothing.
:::rust
- If you made the client with {probe}, this waits for the terminal's answer, for up to half a second. Call it before anything else reads the terminal's input.
:::
:::go typescript python dotnet java ruby
- A client that's been closed can't be resumed. Make a new one.
:::

## See also

{suspend}, {feed}, {publish}
