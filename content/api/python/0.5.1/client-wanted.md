# `Client.wanted`

```python
@property
def wanted(self) -> bool
```

Says whether anything is reading your program's tree now, such as a screen reader. Check it before you build a tree, so that your program does no extra work when nothing is.

It's quick enough to check on every frame. The answer can change while your program runs, for example when someone turns their screen reader on.

## Example

```python
if client.wanted:
    error = client.publish(tree())
    if error:
        log(error)
```

## Things to know

- It's false until the terminal has said that it supports OSC 508, and while the client is suspended.
- It doesn't say that a screen reader is running. Other tools read trees too, such as AI agents and tests.

## See also

[`Client.publish`](client-publish.md), [`Client.supported`](client-supported.md), [`Client.feed`](client-feed.md)
