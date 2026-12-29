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

The key of the element to act on. It's always one that was in the last tree you published.

### `name`

```python
name: ActionName
```

What to do to it. It's always something that the element listed. See [`ActionName`](actionname.md).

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

The number to change the element to, when someone sets the value of something with a number, such as a slider.

### `selection`

```python
selection: Optional[Selection] = None
```

For `set_selection`.
