Why a tree couldn't be sent. It nearly always means a bug in how the tree is built, because the terminal would turn the same tree down. The terminal keeps the last tree that could be sent.

:::python
Its `code` says which problem it is:

- `too-deep`: elements are nested more than 64 levels deep.
- `too-many-children`: one element has more than 2000 children.
- `too-many-nodes`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `too-large`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.
:::
:::ruby
Its `code` says which problem it is:

- `:too_deep`: elements are nested more than 64 levels deep.
- `:too_many_children`: one element has more than 2000 children.
- `:too_many_nodes`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `:too_large`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.
:::
:::typescript python dotnet java ruby
{publish} returns it. If it stopped your program instead, that would happen only to people whose assistive technology reads the tree.
:::
:::rust go
{publish} returns it.
:::
:::c
{publish}, {clear} and {announce} return it, and {strerror} puts it in words. `OSC508_OK` is 0, so you can write `if (error)`.
:::
