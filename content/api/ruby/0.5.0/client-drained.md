# `Client#drained?`

```ruby
def drained?: () -> bool
```

Says whether the terminal has answered everything that the client asked it.

You need it if your program reads its input on the same thread that calls [`Client#suspend`](client-suspend.md) or [`Client#close`](client-close.md). Call those with a `timeout` of 0, and then keep passing input to [`Client#feed`](client-feed.md) until this is true. After that, none of the terminal's messages can end up in the program that uses the terminal next.

## Example

```ruby
client.close(timeout: 0)
# Stops if nothing arrives for a second.
until client.drained? || !$stdin.wait_readable(1)
  client.feed($stdin.readpartial(4096))
end
```

## Things to know

- A terminal that never answers would leave this false, so stop after a second or so.

## See also

[`Client#suspend`](client-suspend.md), [`Client#close`](client-close.md), [`Client#feed`](client-feed.md)
