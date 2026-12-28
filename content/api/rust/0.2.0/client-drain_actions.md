# `Client::drain_actions`

```rust
pub fn drain_actions(&self) -> Vec<Action>
```

Takes the actions that have arrived since the last call. An action is something that someone asked your program to do through a screen reader or another tool, such as clicking a button.

Call it after [`Client::feed`](client-feed.md), and do what each action says.

## Returns

Each [`Action`](action.md), oldest first. Empty if there are none.

## Example

```rust
for action in client.drain_actions() {
    match action.name {
        ActionName::Click => open(&action.key),
        ActionName::Focus => select(&action.key),
        _ => {}
    }
}
```

## Things to know

- Only actions that the element lists in `actions` or `custom_actions` arrive, so handle each one that you list.
- An action's `key` is the key of an element in the last tree you published. The list may have changed since you drew it, so check that what it names still exists.
- Publish again once you've handled them, so that the tree shows what changed.

## See also

[`Client::feed`](client-feed.md), [`Client::set_waker`](client-set_waker.md), [`Action`](action.md), [`Element`](element.md)
