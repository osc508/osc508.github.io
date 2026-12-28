"use client";
import { useEffect, useRef } from "react";

// The contents list beside the spec, patterns and examples. It marks the section that's being read, and folds on small screens.
export function Contents({ sections }) {
  const nav = useRef(null);
  useEffect(() => {
    const toc = nav.current;
    const narrow = matchMedia("(max-width: 56rem)");
    const fold = () => { toc.querySelector("details").open = !narrow.matches; };
    narrow.addEventListener("change", fold);
    fold();

    const links = new Map([...toc.querySelectorAll("a")].map((a) => [a.hash.slice(1), a]));
    const headings = [...document.querySelectorAll("main h2")];
    let current;
    const mark = () => {
      const passed = headings.filter((h) => h.getBoundingClientRect().top < innerHeight / 3);
      const link = links.get(passed.at(-1)?.id);
      if (link === current) return;
      current?.removeAttribute("aria-current");
      link?.setAttribute("aria-current", "true");
      current = link;
      // Keep it in view inside the sidebar without moving the page.
      if (link && toc.scrollHeight > toc.clientHeight) toc.scrollTop = link.offsetTop - toc.clientHeight / 2;
    };
    addEventListener("scroll", mark, { passive: true });
    mark();
    return () => {
      narrow.removeEventListener("change", fold);
      removeEventListener("scroll", mark);
    };
  }, []);
  return (
    <nav className="toc" aria-label="Contents" ref={nav}><details open><summary>Contents</summary><ul>
      {sections.map(({ id, html }) => <li key={id}><a href={`#${id}`} dangerouslySetInnerHTML={{ __html: html }} /></li>)}
    </ul></details></nav>
  );
}
