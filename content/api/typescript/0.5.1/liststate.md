# `ListState`

```typescript
interface ListState {
    current?: string
    atItem: boolean
}
```

Which item of a list is current, and whether the person went to it, for [`connectList`](connectlist.md).

## See also

[`connectList`](connectlist.md)

## Fields

### `current`

```typescript
current?: string
```

The key of the item that Enter would choose.

### `atItem`

```typescript
atItem: boolean
```

Whether the user went to that item, such as with the arrow keys. It has to be false again as soon as a key edits the
text or moves the caret, because screen readers only echo typing while the field has the focus.
