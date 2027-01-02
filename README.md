# osc508.github.io

The website for OSC 508, a draft protocol that lets terminal programs send an accessibility tree to the terminal.

It's a Next.js site, built to plain files. A push to `main` publishes it.

```
npm ci
npm run dev      # http://localhost:3000
npm run build    # writes out/, and checks every link
```

- `content/landing.md` is the landing page. `{latest}` in it becomes the latest version of the spec, and `{latest post}` a card for the newest post on the blog. `{demo}` is where `components/landing-demo.jsx` goes: the program of the interactive demo, with its tree and a screen reader's words from `lib/demo-words.mjs`.
- `content/spec` has a copy of every version of the specification, which is written in [osc508/spec](https://github.com/osc508/spec). Don't edit them here. `/specification/` redirects to the latest, and `/specification/history/` lists them all, with a line about each from `lib/version-changes.mjs`. The pages were under `/spec/` before, and those addresses redirect.
- `components/interactive-demo.jsx` is the demo at `/specification/interactive-demo/`. The part that people use is in `components/demo-program.jsx`, because the landing page has it too. Its program is `lib/demo-program.mjs`, which uses the `osc508` package from npm, and its terminal is `lib/demo-terminal.mjs`. To move it to a newer version of the spec, update that package.
- `app/specification/sequence-diagram` draws the messages of a whole session. `lib/message-sequence.mjs` records them from the demo's program and terminal during the build, and has the text for each. The build fails if the program sends something else than the text expects.
- `content/patterns` and `content/examples` have the pages under `/patterns/` and `/examples/`, in MDX. `content/patterns.mdx` is the list of patterns, and the drawings on it are in `components/cards.jsx`. A pattern explains how something should work, and links to its examples. An example has a folder of the same name with its program in every language. The page shows those files, so they can be compiled and run as they are. Its demo videos are in `public/assets/examples`. When an example gets a new name or is split up, add the old one to the map in `lib/moved-examples.mjs`, so that its old address redirects. `lib/moved-patterns.mjs` does the same for patterns. A code block marked `tree` gets the colours for this site's way of writing down a tree, from `lib/tree-grammar.json`.
- `content/downloads.mdx` and `content/downloads` have the list of downloads and a page for each program. The list ends with a card for the blog post about them, which is `<PostCard>` with the name of the post's file. Ectoplasm's page was at `/ectoplasm/` before, and that address redirects.
- `content/agents` has the pages for people who use AI agents. The numbers on the skill's page come from the benchmark, so change them only after running it again.
- `content/blog.mdx` and `content/blog` have the blog: its front page, and a file for each post. A post exports its `title`, `description` and `date`, and shows the date with `<Posted>`. The list, the feed at `/blog/feed.xml` and the menu, which has the newest five, come from those. The address is only the file's name, so a post's date can change without breaking links.
- `content/libraries.mdx` and `content/libraries` have the list of libraries and a page for each, with its install steps. The C and Java pages name a version in their install steps, and so does the first line of each C# program in `content/examples`. `npm run add-api` raises them, and `scripts/api/versions.mjs` says where they are.
- `lib/site-map.mjs` makes the menu that's beside every page, from the files in `content`. A new page is added by itself, and an example goes under the patterns that link to it in a list.
- `content/api` has the API reference: a page for each public function and type, in every released version of each library. `npm run add-api` writes it, so don't edit it. The menu only lists a library's pages while you're reading them. The newest version is at `/libraries/go/latest/` as well as its number, and links go to `latest`, so the address that people link to and search engines know stays the same with each release. The docs that used to be at `/rust/`, `/go/` and `/typescript/` lead there too, from the `docs` folder in each library's repository, so change those when a page here gets a new address. The numbered pages of the newest version name the `latest` ones as canonical, and older versions are marked `noindex`.
- `content/api-text` says what a function does, once for all languages. A `:::go` block is only for Go, and `{wanted}` links to what each language calls it. The code in `content/api-text/examples` goes in the texts. `content/api-text/fields` does the same for the fields of a type, with a section for each: its heading has the field's name in every language that calls it something else, and `{.labelled-by}` in its text is what this language calls it. A function or field without a text here gets the comment from its library's code. `lib/counterparts.mjs` says where to look in a language that has nothing by the same name.
- `public/assets/share.png` is the picture that social media shows with a link to any page. `lib/open-graph.mjs` adds it.
- `scripts/write-sitemap.mjs` writes the sitemap from the finished pages. Each page has to name its canonical address, with `lib/alternates.mjs`, or be marked `noindex`, and the build fails if one has neither or both. Outdated versions and redirects aren't in the sitemap.
- `public/assets/site.css` styles the whole site. When you change it, raise the `?v=` number in `app/layout.jsx`, so nobody gets new pages with old styles.

## Writing style

Prefer the passive voice over the first person plural, on every page and in the blog. Write "This example has been tested with VoiceOver" instead of "We've tested this example with VoiceOver", and "the OSC 508 project" instead of "us". Quotations keep their own words.

## Publishing a new version of the spec

Tag it in osc508/spec, and with that repository checked out beside this one, run:

```
npm run update-spec 0.3.18
```

That adds the version and makes it the latest, so the ones before it get a notice that they're outdated. Add a line about what changed to `lib/version-changes.mjs`, which the build needs, then commit and push.

## Publishing a new version of a library

Release it in its own repository. When its package is published, start the [New releases](https://github.com/osc508/osc508.github.io/actions/workflows/new-releases.yml) workflow as the last step, with "Run workflow" on that page or with:

```
gh workflow run new-releases.yml --repo osc508/osc508.github.io --ref main
```

It looks for versions that the site doesn't have and that people can install. It adds their API reference, raises the versions in the install steps and examples, checks that the site builds, and publishes it. One run is enough for all the libraries.

If something public isn't described, the version is still added, with "Not described yet" in the place of the description. The run then fails, with a list of what's missing. To fix it, add a text to `content/api-text` and run the command below with `-- --replace`. If a version can't be added at all, the site stays as it was, and each run fails until that's fixed.

To do it by hand, check that repository out beside this one and run:

```
npm run add-api go 0.2.1
```

That adds its API reference and makes it the latest, so `/latest/` shows it and the version before it gets `noindex`. With `-- --strict` it fails if anything public isn't described. `npm run new-releases` lists what the site doesn't have yet, and with `-- --add` it adds all of it, without needing the other repositories. Rust needs a Rust toolchain, Go needs Go, Python needs Python 3, .NET needs the .NET 10 SDK or later, Java needs a JDK, 21 or later, and Ruby needs Ruby 3.2 or later.
