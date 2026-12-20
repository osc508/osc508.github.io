# osc508.github.io

The website for OSC 508, a draft protocol that lets terminal programs send an accessibility tree to the terminal.

`index.html` is the landing page. The specification lives in [osc508/spec](https://github.com/osc508/spec), whose `gh-pages` branch is served at [osc508.github.io/spec](https://osc508.github.io/spec/). That page uses this site's `assets/site.css` and the icons in `assets`, and has a copy of the header.

Don't add a `spec` folder here: the spec repository's page is served at that path.

Browsers keep `assets/site.css` for a while. When you change it, raise the `?v=` number in `index.html` and in the spec repository's `build.mjs`, so nobody gets new pages with old styles.

## Previewing

```
python3 -m http.server 5080
```
