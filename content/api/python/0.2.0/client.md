# `Client`

```python
class Client
```

Your program's connection to the terminal for OSC 508. It asks whether the terminal supports the protocol, sends it trees, and passes on what the terminal says back.

Make one when your program starts, and use the same one until it exits.

## Example

```python
client = Client("myapp", terminal.write, on_demand=app.redraw, on_action=app.act)
client.start()

def on_input(data: str) -> None:
    if not client.feed(data):
        app.handle_keys(data)

def after_draw() -> None:
    if client.wanted:
        error = client.publish(app.tree())
        if error:
            log(error)

app.run(on_input, after_draw)
client.close()
```

## Using a client

1. Make it with [`Client()`](client-new.md), and call [`Client.start`](client-start.md) once the terminal is in raw mode.
2. Pass everything your program reads from the terminal to [`Client.feed`](client-feed.md).
3. After each frame, call [`Client.publish`](client-publish.md) if [`Client.wanted`](client-wanted.md) is true.
4. Call [`Client.suspend`](client-suspend.md) before another program uses the terminal, and [`Client.resume`](client-resume.md) afterwards.
5. Call [`Client.close`](client-close.md) before your program exits.

If the terminal doesn't support OSC 508, all of these are safe to call and nothing is sent, so your program doesn't need a separate path for that.

## Threads

You can call its methods from any thread. Callbacks run on the thread that called [`Client.feed`](client-feed.md).
