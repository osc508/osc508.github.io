# `osc508_format`

```c
char *osc508_format(const struct osc508_tree *);
```

Writes a tree out as it would be sent, for a test to compare, one element to
a line, without a terminal (§11.5):

    group "Files"
      option "main.go" selected 1/2 [click] *

The focus is marked with a star. Free the result. Don't log it: it has
everything that's on screen in it (§12.4). Returns NULL without memory.
