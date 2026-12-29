Asks the terminal whether it supports OSC 508. It doesn't wait for the answer, which arrives through {feed}.

If the answer is yes, the session starts by itself, and {wanted} becomes true once something wants to read your program's tree. If it's no, the client stays quiet.

Call it once the terminal is in raw mode. Otherwise the answer can show up on the screen as if someone had typed it.

## Example

@example

## Things to know

- Only the first call does anything.
:::dotnet
- If your program reads keys with `Console.ReadKey`, setting `Console.TreatControlCAsInput` first is enough. It stops the terminal from showing what arrives.
:::
:::go
- If `SkipQuery` is set in the {type.options}, it starts the session without asking.
:::

## See also

{new}, {feed}, {supported}, {close}
