import { Stars } from "./stars.jsx";

export function Header({ page }) {
  const here = (href) => (page === href ? "page" : undefined);
  return (
    <header className="wrap bar">
      <a className="brand" href="/" aria-current={here("/")}><img src="/assets/logo.svg" alt="" width="33" height="27" />OSC 508</a>
      <nav aria-label="Site"><ul>
        <li><a href="/spec/" aria-current={here("/spec/")}>Spec</a></li>
        <li><a href="https://github.com/osc508">GitHub</a></li>
        {page === "/" && <li><Stars /></li>}
      </ul></nav>
    </header>
  );
}
