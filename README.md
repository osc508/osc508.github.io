# osc508.github.io

The website for OSC 508, a draft protocol that lets terminal programs send an accessibility tree to the terminal.

It's a Next.js site, built to plain files. A push to `main` publishes it.

```
npm ci
npm run dev      # http://localhost:3000
npm run build    # writes out/, and checks every link
```

- `content/landing.md` is the landing page. `{latest}` in it becomes the latest version of the spec.
- `content/spec` has a copy of every version of the specification, which is written in [osc508/spec](https://github.com/osc508/spec). Don't edit them here. `/specification/` redirects to the latest, and `/specification/history/` lists them all. The pages were under `/spec/` before, and those addresses redirect.
- `content/patterns` and `content/examples` have the pages under `/patterns/` and `/examples/`, in MDX. `content/patterns.mdx` is the list of patterns, and the drawings on it are in `components/cards.jsx`. A pattern explains how something should work, and links to its examples. An example has a folder of the same name with its program in every language. The page shows those files, so they can be compiled and run as they are. Its demo videos are in `public/assets/examples`. A code block marked `tree` gets the colours for our way of writing down a tree, from `lib/tree-grammar.json`.
- `content/downloads.mdx` and `content/downloads` have the list of downloads and a page for each program. Ectoplasm's page was at `/ectoplasm/` before, and that address redirects.
- `content/libraries.mdx` and `content/libraries` have the list of libraries and a page for each, with its install steps. The C page names a version in its download commands, so raise it after a release of the C library.
- `lib/site-map.mjs` makes the menu that's beside every page, from the files in `content`. A new page is added by itself, and an example goes under the patterns that link to it in a list.
- `public/assets/site.css` styles the whole site. The library docs at `/rust/`, `/go/` and `/typescript/` use it and the icons beside it too, so keep them at the same address. When you change it, raise the `?v=` number in `app/layout.jsx`, so nobody gets new pages with old styles.

## Publishing a new version of the spec

Tag it in osc508/spec, and with that repository checked out beside this one, run:

```
npm run update-spec 0.3.18
```

That adds the version and makes it the latest, so the ones before it get a notice that they're outdated. Then commit and push.
