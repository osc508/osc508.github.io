# `Client.publish`

```typescript
publish(tree: Tree): TreeError | undefined
```

Sends what has changed since the last tree. It does nothing if nothing has, or if no one wants trees.

If the tree can't be sent, it returns the reason, and the terminal still has the last one that could. It doesn't
throw it, because that would stop the program only for the people whose assistive technology reads the tree.
