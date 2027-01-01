# `Checked`

```java
public enum Checked {
    FALSE,
    TRUE,
    MIXED,
}
```

Whether something is checked.

## Values

- `FALSE`: It isn't checked, but can be.
- `TRUE`: It's checked.
- `MIXED`: Some of what it stands for is checked. This is only for a `checkbox` or ` menuitemcheckbox` that stands for several others, when only some of them are checked (§7.3). Terminals take it for false on a `radio`, `menuitemradio` or `switch`.
