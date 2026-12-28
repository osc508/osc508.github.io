"use client";
import { useEffect, useRef } from "react";

// The menu. It folds on small screens, and starts with the current page in view.
export function Fold({ className, label, summary, children }) {
  const nav = useRef(null);
  useEffect(() => {
    const narrow = matchMedia("(max-width: 75rem)");
    const fold = () => { nav.current.querySelector("details").open = !narrow.matches; };
    narrow.addEventListener("change", fold);
    fold();
    const current = nav.current.querySelector("[aria-current]");
    if (current && !narrow.matches && current.offsetTop > nav.current.clientHeight - 60) nav.current.scrollTop = current.offsetTop - nav.current.clientHeight / 2;
    return () => narrow.removeEventListener("change", fold);
  }, []);
  return <nav className={className} aria-label={label} ref={nav}><details open><summary>{summary}</summary>{children}</details></nav>;
}
