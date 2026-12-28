# `Element`

```python
@dataclass
class Element:
    role: Role
    key: Optional[str] = None
    label: Optional[str] = None
    value: Optional[str] = None
    description: Optional[str] = None
    placeholder: Optional[str] = None
    lang: Optional[str] = None
    actions: Sequence[ActionName] = ()
    custom_actions: Sequence[CustomAction] = ()
    selected: Optional[bool] = None
    checked: Union[bool, Literal["mixed"], None] = None
    expanded: Optional[bool] = None
    pressed: Optional[bool] = None
    busy: bool = False
    disabled: bool = False
    required: bool = False
    invalid: bool = False
    protected: bool = False
    multiline: bool = False
    multiselectable: bool = False
    readonly: bool = False
    num: Optional[float] = None
    min: Optional[float] = None
    max: Optional[float] = None
    step: Optional[float] = None
    pos: Optional[int] = None
    size: Optional[int] = None
    level: Optional[int] = None
    rows: Optional[int] = None
    cols: Optional[int] = None
    row: Optional[int] = None
    col: Optional[int] = None
    live: Optional[Live] = None
    selection: Optional[Selection] = None
    bounds: Optional[Bounds] = None
    labelled_by: Sequence[str] = ()
    described_by: Sequence[str] = ()
    controls: Sequence[str] = ()
    active_descendant: Optional[str] = None
    children: Sequence[Element] = ()
```

One control and what's inside it (§7.3). Fields left out aren't sent.

## Fields

### `role`

```python
role: Role
```

_Not described yet._

### `key`

```python
key: Optional[str] = None
```

Names the element, and has to be the same from one tree to the next for the terminal to see
it as the same element. Use something that belongs to the thing shown, such as a file's path,
rather than its row. Keys are unique in the whole tree. An element with no key is named after
its parent and its place in it, and so is one whose key is already taken.

### `label`

```python
label: Optional[str] = None
```

_Not described yet._

### `value`

```python
value: Optional[str] = None
```

_Not described yet._

### `description`

```python
description: Optional[str] = None
```

_Not described yet._

### `placeholder`

```python
placeholder: Optional[str] = None
```

_Not described yet._

### `lang`

```python
lang: Optional[str] = None
```

_Not described yet._

### `actions`

```python
actions: Sequence[ActionName] = ()
```

Actions the element accepts. The terminal offers no others.

### `custom_actions`

```python
custom_actions: Sequence[CustomAction] = ()
```

_Not described yet._

### `selected`

```python
selected: Optional[bool] = None
```

`False` says the element can be selected but isn't, which is different from leaving it out.

### `checked`

```python
checked: Union[bool, Literal["mixed"], None] = None
```

_Not described yet._

### `expanded`

```python
expanded: Optional[bool] = None
```

_Not described yet._

### `pressed`

```python
pressed: Optional[bool] = None
```

_Not described yet._

### `busy`

```python
busy: bool = False
```

_Not described yet._

### `disabled`

```python
disabled: bool = False
```

_Not described yet._

### `required`

```python
required: bool = False
```

_Not described yet._

### `invalid`

```python
invalid: bool = False
```

_Not described yet._

### `protected`

```python
protected: bool = False
```

A secret. Its value is never sent (§12.3).

### `multiline`

```python
multiline: bool = False
```

_Not described yet._

### `multiselectable`

```python
multiselectable: bool = False
```

_Not described yet._

### `readonly`

```python
readonly: bool = False
```

_Not described yet._

### `num`

```python
num: Optional[float] = None
```

_Not described yet._

### `min`

```python
min: Optional[float] = None
```

_Not described yet._

### `max`

```python
max: Optional[float] = None
```

_Not described yet._

### `step`

```python
step: Optional[float] = None
```

_Not described yet._

### `pos`

```python
pos: Optional[int] = None
```

From 1.

### `size`

```python
size: Optional[int] = None
```

May be more than the elements present, for long lists that only include what's on screen.

### `level`

```python
level: Optional[int] = None
```

_Not described yet._

### `rows`

```python
rows: Optional[int] = None
```

_Not described yet._

### `cols`

```python
cols: Optional[int] = None
```

_Not described yet._

### `row`

```python
row: Optional[int] = None
```

From 0, like `col`.

### `col`

```python
col: Optional[int] = None
```

_Not described yet._

### `live`

```python
live: Optional[Live] = None
```

_Not described yet._

### `selection`

```python
selection: Optional[Selection] = None
```

_Not described yet._

### `bounds`

```python
bounds: Optional[Bounds] = None
```

_Not described yet._

### `labelled_by`

```python
labelled_by: Sequence[str] = ()
```

Keys of other elements in the tree, like the next three.

### `described_by`

```python
described_by: Sequence[str] = ()
```

_Not described yet._

### `controls`

```python
controls: Sequence[str] = ()
```

_Not described yet._

### `active_descendant`

```python
active_descendant: Optional[str] = None
```

_Not described yet._

### `children`

```python
children: Sequence[Element] = ()
```

_Not described yet._
