# `Tree`

```typescript
interface Tree {
  root: Element
    focus?: string
    presentation?: Presentation
    region?: Region
}
```

A program's whole interface, as it is on screen now.

## Fields

### `root`

```typescript
root: Element
```

_Not described yet._

### `focus`

```typescript
focus?: string
```

The key of the element the user's attention is on. Left out, or missing from the tree, means the root.

### `presentation`

```typescript
presentation?: Presentation
```

`replace` if left out.

### `region`

```typescript
region?: Region
```

Left out for fullscreen programs.
