// What the pages in content/patterns, content/examples and content/libraries are made of, besides Markdown.
import { existsSync, readFileSync } from "node:fs";
import { getSingletonHighlighter } from "shiki";
import darkstar from "../lib/themes/darkstar.json";
import lightstar from "../lib/themes/lightstar.json";
import tree from "../lib/tree-grammar.json";
import { latest } from "../lib/versions.mjs";
import { Copy } from "./copy.jsx";
import { Tabs } from "./tabs.jsx";

const languages = [["Python", "py"], ["Rust", "rs"], ["Go", "go"], ["TypeScript", "ts"], ["C#", "cs"], ["Java", "java"], ["Ruby", "rb"], ["C", "c"]];

const names = { sh: "Shell", tree: "Accessibility tree", toml: "TOML", c: "C", json: "JSON", go: "Go", rust: "Rust", typescript: "TypeScript", python: "Python", csharp: "C#", java: "Java", ruby: "Ruby", kotlin: "Kotlin", xml: "XML" };

const themes = { light: lightstar, dark: darkstar };
const plain = lightstar.colors["editor.foreground"];
const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

// The code as HTML, with colours from the themes that the rest of the site's colours come from.
async function highlight(code, name) {
  const lang = name === "tree" ? tree : name;
  const highlighter = await getSingletonHighlighter({ langs: [lang], themes: Object.values(themes) });
  const lines = highlighter.codeToTokensWithThemes(code, { lang: lang.name ?? lang, themes });
  return lines.map((line) => line.map(({ content, variants: { light, dark } }) => {
    if (!content.trim() || !light.color || light.color.toLowerCase() === plain) return escape(content);
    return `<span style="color:light-dark(${light.color},${dark.color})">${escape(content)}</span>`;
  }).join("")).join("\n");
}

// A code block in Markdown. One marked with a language gets colours, except for commands to run, which are marked `sh`.
// `tree` is the way to write down what a program tells the terminal.
export async function Block({ children }) {
  const { className, children: code } = children.props;
  const lang = className?.slice("language-".length);
  if (!lang) return <pre>{children}</pre>;
  const strip = <div className="strip"><span>{names[lang] ?? lang}</span><Copy /></div>;
  if (lang === "sh") return <div className="block">{strip}<pre>{children}</pre></div>;
  return <div className="block">{strip}<pre className="code"><code dangerouslySetInnerHTML={{ __html: await highlight(code.trimEnd(), lang) }} /></pre></div>;
}

// Highlighted code that isn't from MDX, such as the API reference's.
export const CodeBlock = async ({ code, lang }) => (
  <div className="block"><div className="strip"><span>{names[lang] ?? lang}</span><Copy /></div><pre className="code"><code dangerouslySetInnerHTML={{ __html: await highlight(code, lang) }} /></pre></div>
);

// The example's program in one language, highlighted when the site is built.
export async function Program({ example, extension }) {
  const code = readFileSync(`content/examples/${example}/${example}.${extension}`, "utf8").trimEnd();
  return <div className="block"><div className="strip"><span>{example}.{extension}</span><Copy /></div><pre className="code program"><code dangerouslySetInnerHTML={{ __html: await highlight(code, extension) }} /></pre></div>;
}

// The same in every language.
export function Code({ example }) {
  const tabs = languages.map(([name, extension]) => ({ name, panel: <Program example={example} extension={extension} /> }));
  return <Tabs label="Language" remember="language" tabs={tabs} />;
}

// The most used first: https://webaim.org/projects/screenreadersurvey11/#used
const readers = [
  ["JAWS", "Windows Terminal"],
  ["NVDA", "Windows Terminal"],
  ["VoiceOver", "Ghostty on macOS"],
  ["Narrator", "Windows Terminal"],
  ["Orca", "GNOME Terminal on Linux"],
];

// A video of the example with each screen reader. A reader without one yet says so.
// mac and windows are the terminals of the videos there, if they aren't the usual ones.
export function Demos({ example, mac = "Ghostty on macOS", windows = "Windows Terminal" }) {
  const terminals = { "Ghostty on macOS": mac, "Windows Terminal": windows };
  const tabs = readers.map(([name, terminal]) => {
    const file = `/assets/examples/${example}/${name.toLowerCase()}`;
    const has = (extension) => existsSync(`public${file}.${extension}`);
    if (!has("mp4")) return { name, panel: <p>This demo isn’t ready yet.</p> };
    return { name, panel: (
      <>
        <video controls preload="metadata" width="960" height="540" src={`${file}.mp4`} poster={`${file}.jpg`} aria-label={`Demo with ${name}`}>
          {has("vtt") && <track kind="captions" srcLang="en" label="What it says" src={`${file}.vtt`} />}
        </video>
        <p>{name} in {terminals[terminal] ?? terminal}.</p>
      </>
    ) };
  });
  return <Tabs label="Screen reader" remember="screen-reader" tabs={tabs} open="NVDA" />;
}

// A drawing of a program, which is a code block inside this, with a description of it. The CSS makes the text
// smaller on a narrow screen, so that the drawing's longest line fits without wrapping.
export function Art({ alt, children }) {
  const lines = children.props.children.props.children.trimEnd().split("\n");
  const cols = Math.max(...lines.map((line) => [...line].length));
  return <div className="drawing" role="img" aria-label={alt} style={{ "--cols": cols }}>{children}</div>;
}

// A link to a section of the latest spec.
export const Spec = ({ id, children }) => <a href={`/specification/${latest}/#${id}`}>{children}</a>;
