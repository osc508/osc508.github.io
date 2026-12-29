"use client";
import { useId } from "react";

// A named list in the menu. The name is a label rather than a heading, because the folded menu comes before the page's own <h1>.
// The menu is in the page twice, so the id has to come from here to be different in each.
export function Group({ name, children }) {
  const id = useId();
  return (
    <section>
      <p id={id}>{name}</p>
      <ul aria-labelledby={id}>{children}</ul>
    </section>
  );
}
