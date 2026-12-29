# `Client.Start`

```csharp
public void Start()
```

Asks the terminal whether it supports OSC 508. It doesn't wait for the answer, which arrives through [`Client.Feed`](client-feed.md).

If the answer is yes, the session starts by itself, and [`Client.Wanted`](client-wanted.md) becomes true once something wants to read your program's tree. If it's no, the client stays quiet.

Call it once the terminal is in raw mode. Otherwise the answer can show up on the screen as if someone had typed it.

## Example

```csharp
Console.TreatControlCAsInput = true;
client.Start();
```

## Things to know

- Only the first call does anything.

## See also

[`new Client`](client-new.md), [`Client.Feed`](client-feed.md), [`Client.Supported`](client-supported.md), [`Client.Close`](client-close.md)
