# `new Client`

```java
new Client(String name, Consumer<String> write)
```

Makes a client. It doesn't write anything to the terminal until you call [`Client.start`](client-start.md).

## Parameters

- `name`: Your program's name, as people should hear it.
- `write`: Writes text to the terminal straight away, so flush `System.out` after printing to it. Nothing else can be written in the middle of one call's text, but other output can go between calls.



## Example

```java
Client client = new Client("myapp", text -> {
    System.out.print(text);
    System.out.flush();
});
client.onDemand(app::redraw);
client.onAction(app::act);
client.start();
```

## Things to know

- Callbacks run while [`Client.feed`](client-feed.md) is running. If your program has an event loop, have them add to it instead of drawing right away.
- Set the callbacks before you call [`Client.start`](client-start.md). They're described on the page for [`Client`](client.md).
- Without a callback for actions, screen reader users can read your program's interface but can't act on it through the tree.

## See also

[`Client.start`](client-start.md), [`Client.feed`](client-feed.md), [`Client.publish`](client-publish.md)
