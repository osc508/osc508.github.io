# `Selection`

```typescript
interface Selection {
  anchor: number
  focus: number
}
```

A caret, when both ends are equal, or a selection, in code points into `value`. See [`codePointOffset`](codepointoffset.md).

## Fields

### `anchor`

```typescript
anchor: number
```

Where the selection starts, which is the end that stays put while people change it. It can come after `focus`.

It's counted in Unicode code points from 0, which isn't how JavaScript counts. [`codePointOffset`](codepointoffset.md) converts from an index in a string.

### `focus`

```typescript
focus: number
```

Where the caret is, counted in the same way. It's the same as `anchor` when nothing is selected.
