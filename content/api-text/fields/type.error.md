## name

Always `TreeError`.

## code

:::dotnet
What's wrong with the tree. See {type.treeerrorcode}.
:::
:::rust go typescript python c
What's wrong with the tree:

- `too-deep`: elements are nested more than 64 levels deep.
- `too-many-children`: one element has more than 2000 children.
- `too-many-nodes`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `too-large`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.
:::
