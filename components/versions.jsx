"use client";
import { useEffect, useRef } from "react";

// The version picker. Closed, it's one line however many versions there are. Open, it covers the page below it,
// with a row for each minor release. It opens and closes without JavaScript, which only adds more ways to close it.
export function Versions({ rows, version, latest }) {
  const nav = useRef(null);
  useEffect(() => {
    const details = nav.current.querySelector("details");
    const outside = ({ target }) => { if (!nav.current.contains(target)) details.open = false; };
    const escape = ({ key }) => {
      if (key !== "Escape" || !details.open) return;
      details.open = false;
      details.querySelector("summary").focus();
    };
    // Without focusin, the list would cover whatever Tab reaches after it.
    const listeners = { pointerdown: outside, focusin: outside, keydown: escape };
    for (const [type, listener] of Object.entries(listeners)) document.addEventListener(type, listener);
    return () => { for (const [type, listener] of Object.entries(listeners)) document.removeEventListener(type, listener); };
  }, []);
  return (
    <nav className="versions" aria-label="Version" ref={nav}><details>
      <summary>{`Version ${version}${version === latest ? " (latest)" : ""}`}</summary>
      <ul>{rows.map(({ minor, links }) => (
        <li key={minor}><span id={`v${minor}`}>{minor}</span><ul aria-labelledby={`v${minor}`}>
          {links.map(({ v, href }) => <li key={v}><a href={href} aria-current={v === version ? "page" : undefined}>{v}</a>{v === latest && " (latest)"}</li>)}
        </ul></li>
      ))}</ul>
    </details></nav>
  );
}
