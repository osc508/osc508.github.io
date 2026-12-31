# `osc508_input`

```c
enum osc508_input {
	OSC508_INPUT_OTHER,
	OSC508_INPUT_MESSAGE,
	OSC508_INPUT_PARTIAL
};
```

What [`osc508_feed`](osc508_feed.md) found.

## Values

- `OSC508_INPUT_OTHER`: Something else was in there, so it's for the program to handle.
- `OSC508_INPUT_MESSAGE`: Nothing but whole messages from the terminal, which can be dropped.
- `OSC508_INPUT_PARTIAL`: It ends partway through a sequence. A program that reads one byte at a time, and knows the sequence is the terminal's, keeps going until it gets one of the others.
