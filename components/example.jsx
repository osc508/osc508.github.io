// What the pages in content/examples are made of, besides Markdown.
import { readFileSync } from "node:fs";
import { latest } from "../lib/versions.mjs";
import { Languages } from "./languages.jsx";

const languages = [["Rust", "rs"], ["Go", "go"], ["TypeScript", "ts"], ["Python", "py"], ["C", "c"]];

// The example's program in every language.
export function Code({ example, label }) {
  const programs = languages.map(([language, extension]) => ({
    language,
    code: readFileSync(`content/examples/${example}/${example}.${extension}`, "utf8").trimEnd(),
  }));
  return <Languages label={label} programs={programs} />;
}

// A drawing of a program, which is a code block inside this, with a description of it.
export const Art = ({ alt, children }) => <div role="img" aria-label={alt}>{children}</div>;

// A link to a section of the latest spec.
export const Spec = ({ id, children }) => <a href={`/spec/${latest}/#${id}`}>{children}</a>;
