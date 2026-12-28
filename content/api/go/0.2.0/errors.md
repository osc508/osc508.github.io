# `Errors`

Why a tree can't be sent. These are bugs in the program: the terminal would
turn the tree down too.

## Values

- `ErrNoRoot = errors.New("osc508: the tree has no root")`
- `ErrTooDeep = errors.New("osc508: the tree is more than 64 levels deep")`
- `ErrTooManyNodes = errors.New("osc508: the tree has more nodes than the terminal takes")`
- `ErrTooManyChildren = errors.New("osc508: an element has more than 2000 children")`
- `ErrTooLarge = errors.New("osc508: the update is larger than the terminal takes")`
