# `osc508_state`

```c
enum osc508_state {
	OSC508_UNSET,
	OSC508_FALSE,
	OSC508_TRUE,
	OSC508_MIXED
};
```

A true or false that can also be left out, which is what zero does. "Not
selected" and "can't be selected" are different things.

## Values

- `OSC508_UNSET`
- `OSC508_FALSE`
- `OSC508_TRUE`
- `OSC508_MIXED`: for checked only
