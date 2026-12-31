# `Tree.format`

```java
public String format()
```

Writes the tree out as it would be sent, for a test to compare, one element to a line,
without a terminal (§11.5):

```text
group "Files"
  option "Main.java" selected 1/2 [click] *
```

The focus is marked with a star. Don't log the result: it has everything that's on screen
in it (§12.4).

## Returns

The lines, with no line break after the last.
