# `CustomAction`

```csharp
public readonly record struct CustomAction(int Id, string Label)
```

An action of the program's own (§9.2).

## Properties

### `Id`

```csharp
int Id
```

A number from 1 to 65535 that tells the action apart from the element's others. Your program gets it back when someone chooses the action. An action with any other number isn't sent.

### `Label`

```csharp
string Label
```

What the action does, in the words that people choose it by, such as "Stage file".
