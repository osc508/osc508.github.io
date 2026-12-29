"use client";
import { useEffect, useRef } from "react";

// The menu, which starts with the current page in view. It's in the page twice, open for wide screens and folded for small ones,
// and the stylesheet shows one of them. Folding a single one with JavaScript would flash it open first.
// The page itself goes between them: the open one has a lot of links, which would all be Tab stops on the way to it.
export function Fold({ className, label, summary, menu, children }) {
  const nav = useRef(null);
  useEffect(() => {
    const current = nav.current.querySelector("[aria-current]");
    if (current && current.offsetTop > nav.current.clientHeight - 100) nav.current.scrollTop = current.offsetTop - nav.current.clientHeight / 2;
  }, []);
  return (
    <>
      <nav className={`${className} folded`} aria-label={label}><details><summary>{summary}</summary>{menu}</details></nav>
      {children}
      <nav className={className} aria-label={label} ref={nav}>{menu}</nav>
    </>
  );
}
