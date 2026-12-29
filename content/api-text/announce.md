Asks a screen reader to say something that isn't on screen, such as "Copied to clipboard".

If the message is on screen, don't use this. Put it in the tree as an element with the `status` role, or `alert` if it's urgent. Then people can also go back and read it again.

## Parameters

- `text`: What to say. Keep it short: anything past 1024 bytes is cut off.
:::rust
- `priority`: `Priority::Polite` waits until the screen reader has finished speaking. `Priority::Assertive` interrupts it, so save that for what can't wait. See {type.priority}.
:::
:::go
- `priority`: `PriorityPolite` waits until the screen reader has finished speaking. `PriorityAssertive` interrupts it, so save that for what can't wait. See {type.priority}.
:::
:::typescript python
- `priority`: `"polite"` waits until the screen reader has finished speaking, and is what you get if you leave it out. `"assertive"` interrupts it, so save that for what can't wait. See {type.priority}.
:::
:::dotnet
- `priority`: `Priority.Polite` waits until the screen reader has finished speaking, and is what you get if you leave it out. `Priority.Assertive` interrupts it, so save that for what can't wait. See {type.priority}.
:::
:::java
- `priority`: `Priority.POLITE` waits until the screen reader has finished speaking, and is what you get if you leave it out. `Priority.ASSERTIVE` interrupts it, so save that for what can't wait. See {type.priority}.
:::
:::ruby
- `priority`: `:polite` waits until the screen reader has finished speaking, and is what you get if you leave it out. `:assertive` interrupts it, so save that for what can't wait. See {type.priority}.
:::
:::c
- `priority`: `OSC508_PRIORITY_POLITE` waits until the screen reader has finished speaking. `OSC508_PRIORITY_ASSERTIVE` interrupts it, so save that for what can't wait. See {type.priority}.
:::

:::rust go c
## Returns
:::

:::rust
`Ok(())`, or an {type.error} if the terminal can't be written to.
:::
:::go
`nil`, or the error from the `io.Writer` you gave {new}.
:::
:::c
`OSC508_OK`, or an {type.error} if there was no memory for the message or the terminal can't be written to.
:::

## Example

@example

## Things to know

- If nothing is reading trees, it does nothing, so you don't need to check {wanted} first.
- The message isn't kept for later. A screen reader that starts afterwards doesn't say it.

## See also

{publish}, {type.priority}, {type.element}
