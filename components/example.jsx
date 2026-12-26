// What the pages in content/examples are made of, besides Markdown.
import { readFileSync } from "node:fs";
import { latest } from "../lib/versions.mjs";
import { Languages } from "./languages.jsx";

const languages = [["Rust", "rs"], ["Go", "go"], ["TypeScript", "ts"], ["Python", "py"], ["C", "c"]];

// The example's program in every language, or one region of it:
// what's between a "region name" comment and the next "endregion" comment.
export function Code({ example, region, label }) {
  const programs = languages.map(([language, extension]) => {
    let lines = readFileSync(`content/examples/${example}/${example}.${extension}`, "utf8").trimEnd().split("\n");
    if (region) {
      const start = lines.findIndex((line) => line.includes(` region ${region}`));
      const end = lines.findIndex((line, i) => i > start && line.includes(" endregion"));
      if (start < 0 || end < 0) throw new Error(`${example}.${extension} has no region ${region}`);
      const indent = /^\s*/.exec(lines[start])[0];
      lines = lines.slice(start + 1, end).map((line) => (line.startsWith(indent) ? line.slice(indent.length) : line));
    }
    return { language, code: lines.filter((line) => !/^\s*(\/\/|#|\/\*) (end)?region\b/.test(line)).join("\n").trimEnd() };
  });
  return <Languages label={label} programs={programs} />;
}

// A drawing of a program, which is a code block inside this, with a description of it.
export const Art = ({ alt, children }) => <div role="img" aria-label={alt}>{children}</div>;

// A link to a section of the latest spec.
export const Spec = ({ id, children }) => <a href={`/spec/${latest}/#${id}`}>{children}</a>;
