## on-demand

Called when the terminal starts wanting trees, or needs a whole one again. Draw a frame, and publish its tree.

Set it before you call {start}.

## on-action

Called with an {type.action} when someone uses a screen reader, or another tool, to act on an element. If you leave it out, the terminal is told that your program doesn't take actions.

Set it before you call {start}.

## text-actions

:::dotnet
Whether your program can take actions that carry text, such as filling in a field. Only turn it on if OSC sequences in your program's input reach {feed}, and your own key handling doesn't take them for typing. Leave it off if you read keys with `Console.ReadKey`, which loses part of them.
:::
:::java
Whether your program can take actions that carry text, such as filling in a field. Only turn it on if OSC sequences in your program's input reach {feed}, and your own key handling doesn't take them for typing.
:::

Set it before you call {start}.
