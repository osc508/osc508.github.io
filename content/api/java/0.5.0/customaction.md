# `CustomAction`

```java
public final class CustomAction {
    public CustomAction(int id, String label)
    public int id()
    public String label()
}
```

An action of the program's own (§9.2).

## Properties

### `id`

```java
public int id()
```

A number from 1 to 65535 that tells the action apart from the element's others. Your program gets it back when someone chooses the action. An action with any other number isn't sent.

### `label`

```java
public String label()
```

What the action does, in the words that people choose it by, such as "Stage file".
