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
- If your program reads keys with `Console.ReadKey`, setting `Console.TreatControlCAsInput` first is enough. It stops the terminal from showing what arrives.

## See also

[`new Client`](client-new.md), [`Client.Feed`](client-feed.md), [`Client.Supported`](client-supported.md), [`Client.Close`](client-close.md)
