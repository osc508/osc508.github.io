# `Client`

```ruby
class OSC508::Client
```

Your program's connection to the terminal for OSC 508. It asks whether the terminal supports the protocol, sends it trees, and passes on what the terminal says back.

Make one when your program starts, and use the same one until it exits.

## Example

```ruby
client = OSC508::Client.new("myapp", on_demand: app.method(:redraw), on_action: app.method(:act))
client.start

app.on_input do |data|
  app.handle_keys(data) unless client.feed(data)
end

app.after_draw do
  error = client.publish(app.tree) if client.wanted?
  log(error) if error
end

app.run
client.close
```

## Using a client

1. Make it with [`Client.new`](client-new.md), and call [`Client#start`](client-start.md) once the terminal is in raw mode.
2. Pass everything your program reads from the terminal to [`Client#feed`](client-feed.md).
3. After each frame, call [`Client#publish`](client-publish.md) if [`Client#wanted?`](client-wanted.md) is true.
4. Call [`Client#suspend`](client-suspend.md) before another program uses the terminal, and [`Client#resume`](client-resume.md) afterwards.
5. Call [`Client#close`](client-close.md) before your program exits.

If the terminal doesn't support OSC 508, all of these are safe to call and nothing is sent, so your program doesn't need a separate path for that.

## Threads

You can call its methods from any thread. Callbacks run on the thread that called [`Client#feed`](client-feed.md).
Only [`Client#wanted?`](client-wanted.md) works in a signal handler, because Ruby doesn't allow locks there.
