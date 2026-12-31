Runs the code that an element has for an action, which is its `onAction`.

With it, each element says what happens when someone acts on it, in the same place as its label and its role. You don't need a table from keys to code, or a check for which kind of element it was.

## Parameters

- `action`: The {type.action} that the client's own `onAction` was called with.

## Returns

`true` if the element had code to run. Otherwise `false`, and you handle the action yourself.

## Example

@example

## Things to know

- It goes by the newest tree that you published. If the element is gone by now, or doesn't list the action any more, nothing happens.
- You can call it later, such as from your framework's own queue, with `onAction: (action) => queueMicrotask(() => client.handle(action))`.
- The `void` in the example is for TypeScript, which can't work out the client's type if its own callback returns something from it.

## See also

{type.element}, {type.action}, {type.options}
