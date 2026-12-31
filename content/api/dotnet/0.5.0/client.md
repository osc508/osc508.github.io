# `Client`

```csharp
public sealed class Client : IDisposable
```

Your program's connection to the terminal for OSC 508. It asks whether the terminal supports the protocol, sends it trees, and passes on what the terminal says back.

Make one when your program starts, and use the same one until it exits.

## Example

```csharp
var client = new Client("myapp", Console.Write);
client.OnDemand = app.Redraw;
client.OnAction = app.Act;
client.Start();

void OnInput(string input)
{
    if (!client.Feed(input))
        app.HandleKeys(input);
}

void AfterDraw()
{
    if (client.Wanted && client.Publish(app.Tree()) is { } error)
        log(error);
}

app.Run(OnInput, AfterDraw);
client.Close();
```

## Using a client

1. Make it with [`new Client`](client-new.md), set the callbacks below that you need, and call [`Client.Start`](client-start.md) once the terminal is ready.
2. Pass everything your program reads from the terminal to [`Client.Feed`](client-feed.md).
3. After each frame, call [`Client.Publish`](client-publish.md) if [`Client.Wanted`](client-wanted.md) is true.
4. Call [`Client.Suspend`](client-suspend.md) before another program uses the terminal, and [`Client.Resume`](client-resume.md) afterwards.
5. Call [`Client.Close`](client-close.md) before your program exits.

If the terminal doesn't support OSC 508, all of these are safe to call and nothing is sent, so your program doesn't need a separate path for that.

## Threads

You can call its methods from any thread. Callbacks run on the thread that called [`Client.Feed`](client-feed.md).

## Properties

### `OnDemand`

```csharp
public Action? OnDemand { get; set; }
```

Called when the terminal starts wanting trees, or needs a whole one again. Draw a frame, and publish its tree.

Set it before you call [`Client.Start`](client-start.md).

### `OnAction`

```csharp
public Action<ActionRequest>? OnAction { get; set; }
```

Called with an [`ActionRequest`](actionrequest.md) when someone uses a screen reader, or another tool, to act on an element. If you leave it out, the terminal is told that your program doesn't take actions.

Set it before you call [`Client.Start`](client-start.md).

### `TextActions`

```csharp
public bool TextActions { get; set; }
```

Whether your program can take actions that carry text, such as filling in a field. Only turn it on if OSC sequences in your program's input reach [`Client.Feed`](client-feed.md), and your own key handling doesn't take them for typing. Leave it off if you read keys with `Console.ReadKey`, which loses part of them.

Set it before you call [`Client.Start`](client-start.md).
