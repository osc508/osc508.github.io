import { latest } from "../lib/versions.mjs";

const links = [["Spec", `/specification/${latest}/`, "/specification/"], ["Patterns", "/patterns/"], ["Libraries", "/libraries/"], ["Downloads", "/downloads/"], ["Blog", "/blog/"]];

export function Header({ here = "" }) {
  // "page" for the page itself, and "true" for a page inside that section.
  const current = (href, section = href) => (here === href ? "page" : here.startsWith(section) || (section === "/patterns/" && here.startsWith("/examples/")) ? "true" : undefined);
  return (
    <header className="top"><div className="wrap bar">
      <a className="brand" href="/" aria-current={here === "/" ? "page" : undefined}><img src="/assets/logo.svg" alt="" width="33" height="27" />OSC 508</a>
      <nav aria-label="Site"><ul>
        {links.map(([name, href, section]) => <li key={name}><a href={href} aria-current={current(href, section)}>{name}</a></li>)}
        <li><a href="https://github.com/osc508">GitHub</a></li>
      </ul></nav>
    </div></header>
  );
}
