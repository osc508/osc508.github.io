"use client";
import { useEffect, useRef } from "react";

// A section's own smaller sections are in a list inside its item.
const List = ({ sections }) => (
  <ul>
    {sections.map(({ id, html, sections: inner = [] }) => (
      <li key={id}><a href={`#${id}`} dangerouslySetInnerHTML={{ __html: html }} />{inner.length > 0 && <List sections={inner} />}</li>
    ))}
  </ul>
);

// The contents list beside the spec, patterns and examples. It marks the section that's being read.
// Like the menu, it's in the page twice, open for wide screens and folded for small ones, and the stylesheet shows one of them.
export function Contents({ sections }) {
  const nav = useRef(null);
  const folded = useRef(null);
  useEffect(() => {
    const toc = nav.current;
    const links = [toc, folded.current].map((list) => new Map([...list.querySelectorAll("a")].map((a) => [a.hash.slice(1), a])));
    // The spec's list leaves out its smaller headings, so they don't count here either.
    const headings = [...document.querySelectorAll("main :is(h2, h3)")].filter((h) => links[0].has(h.id));
    let current;
    const mark = () => {
      const passed = headings.filter((h) => h.getBoundingClientRect().top < innerHeight / 3);
      const id = passed.at(-1)?.id;
      if (id === current) return;
      for (const list of links) {
        list.get(current)?.removeAttribute("aria-current");
        list.get(id)?.setAttribute("aria-current", "true");
      }
      current = id;
      const link = links[0].get(id);
      // Keep it in view inside the sidebar without moving the page.
      if (link && toc.scrollHeight > toc.clientHeight) toc.scrollTop = link.offsetTop - toc.clientHeight / 2;
    };
    addEventListener("scroll", mark, { passive: true });
    mark();
    return () => removeEventListener("scroll", mark);
  }, []);
  const list = <List sections={sections} />;
  return (
    <>
      <nav className="toc" aria-label="Contents" ref={nav}><details open><summary>Contents</summary>{list}</details></nav>
      <nav className="toc folded" aria-label="Contents" ref={folded}><details><summary>Contents</summary>{list}</details></nav>
    </>
  );
}
