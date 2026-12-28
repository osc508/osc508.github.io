# `Client.publish`

```python
def publish(self, tree: Tree) -> TreeError | None
```

Sends what has changed since the last tree. It does nothing if nothing has, or if no one
wants trees.

If the tree can't be sent, it returns the reason, and the terminal still has the last one that
could. It doesn't raise it, because that would stop the program only for the people whose
assistive technology reads the tree.
