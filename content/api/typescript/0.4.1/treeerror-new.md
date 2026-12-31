# `new TreeError`

```typescript
new TreeError(code: keyof typeof reasons)
```

Makes an error of your own. Programs rarely need to, except in tests, because [`Client.publish`](client-publish.md) makes them.

## Parameters

- `code`: What's wrong with the tree. It's one of `too-deep`, `too-many-children`, `too-many-nodes` and `too-large`.
