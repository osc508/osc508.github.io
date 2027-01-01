# `TestNode`

```typescript
interface TestNode extends Omit<
  Element,
  "key" | "protected" | "onAction" | "children" | "labelledBy" | "describedBy" | "controls" | "activeDescendant"
> {
  id: number
  labelledBy?: readonly number[]
  describedBy?: readonly number[]
  controls?: readonly number[]
  activeDescendant?: number
  children: readonly TestNode[]
}
```

An element in the tree that [`TestTerminal`](testterminal.md) keeps. It has the fields of [`Element`](element.md), but as a terminal knows them: with an `id` in place of its key, and ids where the element had other elements' keys.

## Fields

### `id`

```typescript
id: number
```

The number that stands for the element. The library picks it, and it stays the same for as long as the element has the same key.

### `labelledBy`

```typescript
labelledBy?: readonly number[]
```

The ids of the elements that name this one.

### `describedBy`

```typescript
describedBy?: readonly number[]
```

The ids of the elements that say more about this one.

### `controls`

```typescript
controls?: readonly number[]
```

The ids of the elements that this one changes.

### `activeDescendant`

```typescript
activeDescendant?: number
```

The id of the current item, while the focus stays on this element. [`TestTerminal.active`](testterminal-active.md) is that item.

### `children`

```typescript
children: readonly TestNode[]
```

What's inside the element, in reading order.
