# `Errors`

Why a tree couldn't be sent. It nearly always means a bug in how the tree is built, because the terminal would turn the same tree down. The terminal keeps the last tree that could be sent.

[`Client.Publish`](client-publish.md) returns it.

## Values

- `ErrNoRoot = errors.New("osc508: the tree has no root")`
- `ErrTooDeep = errors.New("osc508: the tree is more than 64 levels deep")`
- `ErrTooManyNodes = errors.New("osc508: the tree has more nodes than the terminal takes")`
- `ErrTooManyChildren = errors.New("osc508: an element has more than 2000 children")`
- `ErrTooLarge = errors.New("osc508: the update is larger than the terminal takes")`
