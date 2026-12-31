# `Client.Drained`

```csharp
public bool Drained { get; }
```

Says whether the terminal has answered everything that the client asked it.

You need it if your program reads its input on the same thread that calls [`Client.Suspend`](client-suspend.md) or [`Client.Close`](client-close.md). Call those with `TimeSpan.Zero`, and then keep passing input to [`Client.Feed`](client-feed.md) until this is true. After that, none of the terminal's messages can end up in the program that uses the terminal next.

## Example

```csharp
client.Close(TimeSpan.Zero);
var waited = Stopwatch.StartNew();
while (!client.Drained && waited.Elapsed < TimeSpan.FromSeconds(1))
{
    if (Console.KeyAvailable)
        client.Feed(Console.ReadKey(intercept: true).KeyChar.ToString());
    else
        Thread.Sleep(10);
}
```

## Things to know

- A terminal that never answers would leave this false, so stop after a second or so.

## See also

[`Client.Suspend`](client-suspend.md), [`Client.Close`](client-close.md), [`Client.Feed`](client-feed.md)
