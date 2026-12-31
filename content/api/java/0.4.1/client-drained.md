# `Client.drained`

```java
public boolean drained()
```

Says whether the terminal has answered everything that the client asked it.

You need it if your program reads its input on the same thread that calls [`Client.suspend`](client-suspend.md) or [`Client.close`](client-close.md). Call those with `Duration.ZERO`, and then keep passing input to [`Client.feed`](client-feed.md) until this is true. After that, none of the terminal's messages can end up in the program that uses the terminal next.

## Example

```java
client.close(Duration.ZERO);
byte[] buffer = new byte[4096];
long end = System.nanoTime() + Duration.ofSeconds(1).toNanos();
while (!client.drained() && System.nanoTime() < end) {
    if (System.in.available() > 0) client.feed(buffer, 0, System.in.read(buffer));
    else Thread.sleep(10);
}
```

## Things to know

- A terminal that never answers would leave this false, so stop after a second or so.

## See also

[`Client.suspend`](client-suspend.md), [`Client.close`](client-close.md), [`Client.feed`](client-feed.md)
