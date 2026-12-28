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

_Not described yet._

## Values

- `OSC508_OK`
- `OSC508_ERR_NO_ROOT`
- `OSC508_ERR_TOO_DEEP`: more than 64 levels
- `OSC508_ERR_TOO_MANY_NODES`: more than the terminal takes
- `OSC508_ERR_TOO_MANY_CHILDREN`: more than 2000 in one element
- `OSC508_ERR_TOO_LARGE`: more bytes than the terminal takes
- `OSC508_ERR_MEMORY`
- `OSC508_ERR_WRITE`: the terminal can't be written to: see errno
