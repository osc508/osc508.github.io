// What the pages in content/patterns and content/examples are made of, besides Markdown.
import { existsSync, readFileSync } from "node:fs";
import { codeToTokensWithThemes } from "shiki";
import darkstar from "../lib/themes/darkstar.json";
import lightstar from "../lib/themes/lightstar.json";
import { latest } from "../lib/versions.mjs";
import { Tabs } from "./tabs.jsx";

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
export async function Code({ example }) {
  const tabs = await Promise.all(languages.map(async ([name, extension]) => {
    const code = readFileSync(`content/examples/${example}/${example}.${extension}`, "utf8").trimEnd();
    return { name, panel: <pre><code dangerouslySetInnerHTML={{ __html: await highlight(code, extension) }} /></pre> };
  }));
  return <Tabs label="Language" remember="language" tabs={tabs} />;
}

const readers = [
  ["VoiceOver", "Ghostty on macOS"],
  ["NVDA", "Windows Terminal"],
  ["JAWS", "Windows Terminal"],
  ["Narrator", "Windows Terminal"],
  ["Orca", "GNOME Terminal on Linux"],
];

// A video of the example with each screen reader. A reader without one yet says so, and isn't the one that shows first.
export function Demos({ example, title }) {
  const tabs = readers.map(([name, terminal]) => {
    const file = `/assets/examples/${example}/${name.toLowerCase()}`;
    const has = (extension) => existsSync(`public${file}.${extension}`);
    if (!has("mp4")) return { name, panel: <p>This demo isn’t ready yet.</p> };
    return { name, ready: true, panel: (
      <>
        <video controls preload="metadata" width="960" height="540" src={`${file}.mp4`} poster={`${file}.jpg`} aria-label={`${title} with ${name}`}>
          {has("vtt") && <track kind="captions" srcLang="en" label="What it says" src={`${file}.vtt`} />}
        </video>
        <p>{name} in {terminal}.</p>
      </>
    ) };
  });
  return <Tabs label="Screen reader" remember="screen-reader" tabs={tabs} first={Math.max(tabs.findIndex(({ ready }) => ready), 0)} />;
}

// A drawing of a program, which is a code block inside this, with a description of it.
export const Art = ({ alt, children }) => <div role="img" aria-label={alt}>{children}</div>;

// A link to a section of the latest spec.
export const Spec = ({ id, children }) => <a href={`/spec/${latest}/#${id}`}>{children}</a>;
