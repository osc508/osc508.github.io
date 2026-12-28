# `ActionDetail`

```typescript
type ActionDetail =
  | { name: Exclude<ActionName, "custom" | "set_value" | "set_selection"> }
    | { name: "custom"; customId: number }
    | { name: "set_value"; value?: string; num?: number }
  | { name: "set_selection"; selection: Selection }
```

What to do to an element, as part of an [`Action`](action.md). Check `name` first, and TypeScript then knows which other fields are there.

- `custom` comes with `customId`, the id of one of the element's [`CustomAction`](customaction.md)s.
- `set_value` comes with `value`, for text, or `num`, for something with a number such as a slider. Text has no control characters, except for line breaks and tabs if the element can have several lines.
- `set_selection` comes with `selection`, for where the caret or the selection should go.
- The other actions have only a name.
