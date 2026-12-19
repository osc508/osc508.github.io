# osc508.github.io

The website for OSC 508, a draft protocol that lets terminal programs send an accessibility tree to the terminal.

- `index.html` is the landing page. Its demo is in `assets/demo.js`.
- `spec/osc508.md` is the specification. `spec/index.html` is generated from it.

## Updating the spec

Edit `spec/osc508.md`, then run:

```
node build.mjs
```

Commit both files. The build needs Node and nothing else. It stops if a link or a `§` reference points to a section that doesn't exist. `node build.mjs --check` fails if the page is out of date.

The header is shared: the build copies it from `index.html`, so rebuild after changing it. If the wire format changes, update the demo and the byte examples on the landing page too.

## Previewing

```
python3 -m http.server 5080
```
