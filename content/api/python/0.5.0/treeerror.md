# `TreeError`

```python
class TreeError(Exception)
```

Why a tree couldn't be sent. It nearly always means a bug in how the tree is built, because the terminal would turn the same tree down. The terminal keeps the last tree that could be sent.

Its `code` says which problem it is:

- `too-deep`: elements are nested more than 64 levels deep.
- `too-many-children`: one element has more than 2000 children.
- `too-many-nodes`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `too-large`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.
[`Client.publish`](client-publish.md) returns it. If it stopped your program instead, that would happen only to people whose assistive technology reads the tree.
