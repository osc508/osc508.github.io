// Every page: the header, the menu of the whole site, the page itself, and its contents if it has sections.
import { groups } from "../lib/site-map.mjs";
import { Contents } from "./contents.jsx";
import { Header } from "./header.jsx";
import { Fold } from "./fold.jsx";

const Item = ({ name, href, here, children }) => <li><a href={href} aria-current={href === here ? "page" : undefined}>{name}</a>{children}</li>;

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
