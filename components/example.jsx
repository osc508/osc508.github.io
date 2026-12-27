// What the pages in content/examples are made of, besides Markdown.
import { readFileSync } from "node:fs";
import { codeToTokensWithThemes } from "shiki";
import darkstar from "../lib/themes/darkstar.json";
import lightstar from "../lib/themes/lightstar.json";
import { latest } from "../lib/versions.mjs";
import { Languages } from "./languages.jsx";

const languages = [["Rust", "rs"], ["Go", "go"], ["TypeScript", "ts"], ["Python", "py"], ["C", "c"]];

const themes = { light: lightstar, dark: darkstar };
const plain = lightstar.colors["editor.foreground"];
const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

// The code as HTML, with colours from the themes that the rest of the site's colours come from.
async function highlight(code, lang) {
  const lines = await codeToTokensWithThemes(code, { lang, themes });
  return lines.map((line) => line.map(({ content, variants: { light, dark } }) => {
    if (!content.trim() || light.color.toLowerCase() === plain) return escape(content);
    return `<span style="color:light-dark(${light.color},${dark.color})">${escape(content)}</span>`;
  }).join("")).join("\n");
}

// The example's program in every language, highlighted when the site is built.
export async function Code({ example, label }) {
  const programs = await Promise.all(languages.map(async ([language, extension]) => {
    const code = readFileSync(`content/examples/${example}/${example}.${extension}`, "utf8").trimEnd();
    return { language, html: await highlight(code, extension) };
  }));
  return <Languages label={label} programs={programs} />;
}

// A drawing of a program, which is a code block inside this, with a description of it.
export const Art = ({ alt, children }) => <div role="img" aria-label={alt}>{children}</div>;

// A link to a section of the latest spec.
export const Spec = ({ id, children }) => <a href={`/spec/${latest}/#${id}`}>{children}</a>;
