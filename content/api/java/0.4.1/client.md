# `Client`

```java
public final class Client implements AutoCloseable
```

Your program's connection to the terminal for OSC 508. It asks whether the terminal supports the protocol, sends it trees, and passes on what the terminal says back.

Make one when your program starts, and use the same one until it exits.

## Example

```java
Client client = new Client("myapp", text -> {
    System.out.print(text);
    System.out.flush();
});
client.onDemand(app::redraw);
client.onAction(app::act);
client.start();

Consumer<String> onInput = input -> {
    if (!client.feed(input)) app.handleKeys(input);
};

Runnable afterDraw = () -> {
    if (!client.wanted()) return;
    TreeError error = client.publish(app.tree());
    if (error != null) log.accept(error);
};

app.run(onInput, afterDraw);
client.close();
```

## Using a client

1. Make it with [`new Client`](client-new.md), set the callbacks below that you need, and call [`Client.start`](client-start.md) once the terminal is in raw mode.
2. Pass everything your program reads from the terminal to [`Client.feed`](client-feed.md).
3. After each frame, call [`Client.publish`](client-publish.md) if [`Client.wanted`](client-wanted.md) is true.
4. Call [`Client.suspend`](client-suspend.md) before another program uses the terminal, and [`Client.resume`](client-resume.md) afterwards.
5. Call [`Client.close`](client-close.md) before your program exits.

If the terminal doesn't support OSC 508, all of these are safe to call and nothing is sent, so your program doesn't need a separate path for that.

## Threads

You can call its methods from any thread. Callbacks run on the thread that called [`Client.feed`](client-feed.md).

## Properties

### `onDemand`

```java
public Client onDemand(@Nullable Runnable onDemand)
```

Called when the terminal starts wanting trees, or needs a whole one again. Draw a frame, and publish its tree.

Set it before you call [`Client.start`](client-start.md).

### `onAction`

```java
public Client onAction(@Nullable Consumer<ActionRequest> onAction)
```

Called with an [`ActionRequest`](actionrequest.md) when someone uses a screen reader, or another tool, to act on an element. If you leave it out, the terminal is told that your program doesn't take actions.

Set it before you call [`Client.start`](client-start.md).

### `textActions`

```java
public Client textActions(boolean textActions)
```

Whether your program can take actions that carry text, such as filling in a field. Only turn it on if OSC sequences in your program's input reach [`Client.feed`](client-feed.md), and your own key handling doesn't take them for typing.

Set it before you call [`Client.start`](client-start.md).
