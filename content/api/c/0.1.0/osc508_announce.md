# `osc508_announce`

```c
enum osc508_error osc508_announce(struct osc508 *, const char *text, int assertive);
```

Asks for something to be said that isn't on screen as an element, such as
"Copied to clipboard" (§4). Where it is on screen, use a status element. An
assertive one interrupts. It does nothing if no one wants trees.
