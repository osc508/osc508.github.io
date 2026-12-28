# `Action`

```python
@dataclass(frozen=True)
class Action:
    key: str
    name: ActionName
    custom_id: Optional[int] = None
    value: Optional[str] = None
    num: Optional[float] = None
    selection: Optional[Selection] = None
```

Something a consumer asked the program to do.

## Fields

### `key`

```python
key: str
```

The key of the element to act on.

### `name`

```python
name: ActionName
```

_Not described yet._

### `custom_id`

```python
custom_id: Optional[int] = None
```

For `custom`, the id of one of the element's `custom_actions`.

### `value`

```python
value: Optional[str] = None
```

For `set_value`, unless `num` is there. It has no control characters, except for line breaks
and tabs if the element is multiline.

### `num`

```python
num: Optional[float] = None
```

_Not described yet._

### `selection`

```python
selection: Optional[Selection] = None
```

For `set_selection`.
