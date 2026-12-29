// A library's API reference: the overview of a version, and the page of each function and type in it.
import { LANGS, counterparts, groups, history, overviewTitle, page, pages, summary, url, versionAt, versions } from "../lib/api.mjs";
import { code } from "../scripts/api/names.mjs";
import { CodeBlock } from "./example.jsx";
import { Frame } from "./frame.jsx";
import { Versions } from "./versions.jsx";

const Html = ({ as: Tag = "div", html, ...props }) => <Tag {...props} dangerouslySetInnerHTML={{ __html: html }} />;

// Where a link to GitHub goes, such as "src/client.ts, line 120 on GitHub".
const place = (link) => link.replace(/^.*?\/blob\/[^/]+\/(.+)#L(\d+)$/, "$1, line $2 on GitHub");

export function Reference({ lang, at, slug }) {
  const version = versionAt(lang, at), here = url(lang, at, slug);
  const self = pages(lang, at).find((page) => page.slug === slug);
  const newest = versions(lang)[0];
  const { sections, parts } = self ? page(lang, at, slug) : { sections: groups(lang, at).map(({ name }) => ({ id: name.toLowerCase(), html: name })) };
  const others = languages(lang, self);
  // The same page in another version, or that version's overview if it doesn't have it.
  const other = (v) => url(lang, v === newest ? "latest" : v, self && pages(lang, v).find(({ name }) => name === self.name)?.slug);
  const minor = (v) => v.split(".").slice(0, 2).join(".");
  const rows = [...new Set(versions(lang).map(minor))].map((m) => ({ minor: m, links: versions(lang).filter((v) => minor(v) === m).map((v) => ({ v, href: other(v), current: v === version && (other(v) === here ? "page" : "true") })) }));
  return (
    <Frame here={here} sections={[...sections, ...(others.length ? [{ id: "in-other-languages", html: "In other languages" }] : []), ...(self ? [{ id: "history", html: "History" }, { id: "source-code", html: "Source code" }] : [])]}>
      <main id="main" tabIndex={-1} className="home example api">
        <h1>{self ? <code>{self.name}</code> : overviewTitle(lang, at)}</h1>
        <Versions rows={rows} version={version} latest={newest} />
        {version !== newest && <p className="notice"><strong>This version is outdated.</strong> The latest is <a href={other(newest)}>{newest}</a>.</p>}
        {self ? parts.map(({ html, code, lang: language }, n) => (html ? <Html key={n} className="text" html={html} /> : <CodeBlock key={n} code={code} lang={language} />))
          : <Overview lang={lang} at={at} />}
        {others.length > 0 && <><h2 id="in-other-languages">In other languages</h2><ul>{others}</ul></>}
        {self && (
          <>
            <h2 id="history">History</h2>
            <dl>{history(lang, version, self.name).map(({ version: v, was }) => (
              <div key={v}><dt>{v}</dt><dd>{was === undefined ? "Added." : <><p>Changed from:</p><CodeBlock code={was} lang={code(lang)} /></>}</dd></div>
            ))}</dl>
            <h2 id="source-code">Source code</h2>
            <p><a href={self.source}>{place(self.source)}</a></p>
          </>
        )}
      </main>
    </Frame>
  );
}

// For a library's own page. It goes to the latest version, whichever that is.
export const ReferenceLink = ({ lang }) => <a href={url(lang, "latest")}>{LANGS[lang]} API reference for version {versions(lang)[0]}</a>;

const Overview = ({ lang, at }) => groups(lang, at).map(({ name, pages }) => (
  <section key={name}>
    <h2 id={name.toLowerCase()}>{name}</h2>
    <dl>{pages.map((page) => (
      <div key={page.slug}>
        <dt><a href={url(lang, at, page.slug)}><code>{page.name}</code></a></dt>
        {page.summary ? <Html as="dd" html={summary(lang, at, page.summary)} /> : <dd className="gap">Not described yet.</dd>}
      </div>
    ))}</dl>
  </section>
));

// The same thing in the other libraries, in their latest versions.
const languages = (lang, self) => Object.entries(LANGS).filter(([l]) => l !== lang).flatMap(([l, words]) => {
  if (!self) return [<li key={l}><a href={url(l, "latest")}>{words}</a></li>];
  const found = counterparts(l, lang, self);
  if (!found.length) return [];
  return [
    <li key={l}>{words}: {found.map(({ page, note }, n) => (
      <span key={n}>{n > 0 && " and "}{page && <a href={url(l, "latest", page.slug)}><code>{page.name}</code></a>}{page && note && ", "}{note && <Html as="span" html={note} />}</span>
    ))}</li>,
  ];
});
