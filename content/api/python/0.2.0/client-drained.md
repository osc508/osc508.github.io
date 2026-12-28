# `Client.drained`

```python
@property
def drained(self) -> bool
```

Whether the terminal has answered everything it was asked. After [`Client.suspend`](client-suspend.md) or [`Client.close`](client-close.md), that
means that nothing it sent can reach whatever reads the terminal next.
