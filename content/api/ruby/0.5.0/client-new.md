# `Client.new`

```ruby
def self.new: (
  String name,
  ?_Output output,
  ?on_demand: _OnDemand?,
  ?on_action: _OnAction?,
  ?text_actions: bool
) -> Client
```

Makes a client. It doesn't write anything to the terminal until you call [`Client#start`](client-start.md).

## Parameters

- `name`: Your program's name, as people should hear it.
- `output`: The terminal, or anything else with a `write` method. `$stdout` if you leave it out. Nothing else can be written in the middle of one call's text, but other output can go between calls. If it has a `flush` method, that's called after each message.
- `on_demand`: Called when the terminal starts wanting trees, or needs a whole one again. Draw a frame, and publish its tree.
- `on_action`: Called with an [`Action`](action.md) when someone uses a screen reader, or another tool, to act on an element. If you leave it out, the terminal is told that your program doesn't take actions.
- `text_actions`: Whether your program can take actions that carry text, such as filling in a field. Only set it if OSC sequences in your program's input reach [`Client#feed`](client-feed.md), and your own key handling doesn't take them for typing. Leave it off with the tty-reader gem, which splits them.



## Example

```ruby
client = OSC508::Client.new(
  "myapp",
  $stdout,
  on_demand: -> { app.redraw },
  on_action: ->(action) { app.act(action) }
)
client.start
```

## Things to know

- Callbacks run while [`Client#feed`](client-feed.md) is running. If your program has an event loop, have them add to it instead of drawing right away.
- Without a callback for actions, screen reader users can read your program's interface but can't act on it through the tree.

## See also

[`Client#start`](client-start.md), [`Client#feed`](client-feed.md), [`Client#publish`](client-publish.md)
