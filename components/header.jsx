import { latest } from "../lib/versions.mjs";

export function Header({ page }) {
  const here = (href) => (page === href ? "page" : undefined);
  return (
    <header className="wrap bar">
      <a className="brand" href="/" aria-current={here("/")}><img src="/assets/logo.svg" alt="" width="33" height="27" />OSC 508</a>
      <nav aria-label="Site"><ul>
        <li><a href={`/specification/${latest}/`} aria-current={here("/specification/")}>Spec</a></li>
        <li><a href="/patterns/" aria-current={here("/patterns/")}>Patterns</a></li>
        <li><a href="/libraries/" aria-current={here("/libraries/")}>Libraries</a></li>
        <li><a href="https://github.com/osc508">GitHub</a></li>
      </ul></nav>
    </header>
  );
}
