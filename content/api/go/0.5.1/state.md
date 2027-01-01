# `State`

```go
type State uint8
```

State is a true or false that can also be left out, which is what the zero
value does. "Not selected" and "can't be selected" are different things.

## Values

- `Unset`
- `False`
- `True`
- `Mixed`: Mixed is for Checked only. It is only for a `checkbox` or `menuitemcheckbox` that stands for several others, when only some of them are checked (§7.3). Terminals take it for false on a `radio`, `menuitemradio` or `switch`.
