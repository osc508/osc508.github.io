# `ActionRequest`

```java
public final class ActionRequest {
    public ActionRequest(String key, ActionName name)
    public String key()
    public ActionName name()
    public @Nullable Integer customId()
    public @Nullable String value()
    public @Nullable Double num()
    public @Nullable Selection selection()
}
```

Something a consumer asked the program to do.

## Properties

### `key`

```java
public String key()
```

The key of the element to act on. It's always one that was in the last tree you published.

### `name`

```java
public ActionName name()
```

What to do to it. It's always something that the element listed. See [`ActionName`](actionname.md).

### `customId`

```java
public @Nullable Integer customId()
```

For `ActionName.CUSTOM`, the id of one of the element's custom actions.

### `value`

```java
public @Nullable String value()
```

For `ActionName.SET_VALUE`, the new text, unless `num` is there. It has no
control characters, except for line breaks and tabs if the element is multiline.

### `num`

```java
public @Nullable Double num()
```

The number to change the element to, when someone sets the value of something with a number, such as a slider.

### `selection`

```java
public @Nullable Selection selection()
```

For `ActionName.SET_SELECTION`, the new selection. Convert it with [`Selection.anchorIndex`](selection-anchorindex.md) and [`Selection.focusIndex`](selection-focusindex.md) before using it on a string.
