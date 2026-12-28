// Every page: the header, the menu of the whole site, the page itself, and its contents if it has sections.
import { LANGS, groups as apiGroups, url, versions } from "../lib/api.mjs";
import { groups } from "../lib/site-map.mjs";
import { Contents } from "./contents.jsx";
import { Header } from "./header.jsx";
import { Fold } from "./fold.jsx";

const Item = ({ name, href, here, children }) => <li><a href={href} aria-current={href === here ? "page" : undefined}>{name}</a>{children}</li>;

// A library's API reference only shows on the library's own pages. It has the version that's being read, or else the latest,
// and lists its functions and types once the reader is inside it.
function Api({ lang, here }) {
  const inside = versions(lang).find((version) => here.startsWith(url(lang, version)));
  const version = inside ?? versions(lang)[0];
  return (
    <ul>
      <Item name={`API reference (${version})`} href={url(lang, version)} here={here}>
        {inside && apiGroups(lang, version).map(({ name, pages }) => (
          <section key={name}>
            <h3>{name}</h3>
            <ul>{pages.map((page) => <Item key={page.slug} name={page.short.replace(/^osc508_/, "")} href={url(lang, version, page.slug)} here={here} />)}</ul>
          </section>
        ))}
      </Item>
    </ul>
  );
}

const library = (href) => Object.keys(LANGS).find((lang) => href === `/libraries/${lang}/`);

// A pattern's examples only show on its own page and theirs, so the menu stays short.
function Menu({ here }) {
  return (
    <Fold className="side" label="Pages" summary="All pages">
      {groups.map(({ name, pages }) => (
        <section key={name}>
          <h2>{name}</h2>
          <ul>
            {pages.map((page) => (
              <Item key={page.href} {...page} here={here}>
                {page.pages?.length > 0 && [page, ...page.pages].some(({ href }) => href === here) && (
                  <ul>{page.pages.map((example) => <Item key={example.href} {...example} here={here} />)}</ul>
                )}
                {library(page.href) && here.startsWith(page.href) && <Api lang={library(page.href)} here={here} />}
              </Item>
            ))}
          </ul>
        </section>
      ))}
    </Fold>
  );
}

export function Frame({ here, sections = [], children }) {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Header here={here} />
      <div className="wrap frame">
        <Menu here={here} />
        {sections.length > 0 && <Contents sections={sections} />}
        {children}
      </div>
    </>
  );
}
