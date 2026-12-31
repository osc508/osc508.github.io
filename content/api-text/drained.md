Says whether the terminal has answered everything that the client asked it.

:::typescript
`await client.close()` and `await client.suspend()` wait for this by themselves, so most programs don't need it. You need it if your program can't wait there, and reads its input some other way. If it exits at once, use {drain-sync}.
:::
:::python ruby
You need it if your program reads its input on the same thread that calls {suspend} or {close}. Call those with a `timeout` of 0, and then keep passing input to {feed} until this is true. After that, none of the terminal's messages can end up in the program that uses the terminal next.
:::
:::dotnet
You need it if your program reads its input on the same thread that calls {suspend} or {close}. Call those with `TimeSpan.Zero`, and then keep passing input to {feed} until this is true. After that, none of the terminal's messages can end up in the program that uses the terminal next.
:::
:::java
You need it if your program reads its input on the same thread that calls {suspend} or {close}. Call those with `Duration.ZERO`, and then keep passing input to {feed} until this is true. After that, none of the terminal's messages can end up in the program that uses the terminal next.
:::

## Example

@example

## Things to know

- A terminal that never answers would leave this false, so stop after a second or so.

## See also

{suspend}, {close}, {feed}
