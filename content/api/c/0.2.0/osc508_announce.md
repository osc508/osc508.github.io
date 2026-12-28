# `osc508_announce`

```c
enum osc508_error osc508_announce(struct osc508_client *, const char *text,
				   enum osc508_priority);
```

Asks for something to be said that isn't on screen as an element, such as
"Copied to clipboard" (§4). Where it is on screen, use a status element. It
does nothing if no one wants trees.
