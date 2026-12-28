# `osc508_error`

```c
enum osc508_error {
	OSC508_OK,
	OSC508_ERR_NO_ROOT,
	OSC508_ERR_TOO_DEEP,
	OSC508_ERR_TOO_MANY_NODES,
	OSC508_ERR_TOO_MANY_CHILDREN,
	OSC508_ERR_TOO_LARGE,
	OSC508_ERR_MEMORY,
	OSC508_ERR_WRITE
};
```

Why a tree couldn't be sent. It nearly always means a bug in how the tree is built, because the terminal would turn the same tree down. The terminal keeps the last tree that could be sent.

[`osc508_publish`](osc508_publish.md), [`osc508_clear`](osc508_clear.md) and [`osc508_announce`](osc508_announce.md) return it, and [`osc508_strerror`](osc508_strerror.md) puts it in words. `OSC508_OK` is 0, so you can write `if (error)`.

## Values

- `OSC508_OK`
- `OSC508_ERR_NO_ROOT`
- `OSC508_ERR_TOO_DEEP`: more than 64 levels
- `OSC508_ERR_TOO_MANY_NODES`: more than the terminal takes
- `OSC508_ERR_TOO_MANY_CHILDREN`: more than 2000 in one element
- `OSC508_ERR_TOO_LARGE`: more bytes than the terminal takes
- `OSC508_ERR_MEMORY`
- `OSC508_ERR_WRITE`: the terminal can't be written to: see errno
