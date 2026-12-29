# `TreeError`

```java
public enum TreeError {
    TOO_DEEP,
    TOO_MANY_CHILDREN,
    TOO_MANY_NODES,
    TOO_LARGE,
}
```

Why a tree couldn't be sent. It nearly always means a bug in how the tree is built, because the terminal would turn the same tree down. The terminal keeps the last tree that could be sent.

[`Client.publish`](client-publish.md) returns it. If it stopped your program instead, that would happen only to people whose assistive technology reads the tree.

## Values

- `TOO_DEEP`: The tree is more than 64 levels deep.
- `TOO_MANY_CHILDREN`: An element has more than 2000 children.
- `TOO_MANY_NODES`: The tree has more elements than the terminal takes.
- `TOO_LARGE`: The update is larger than the terminal takes.
