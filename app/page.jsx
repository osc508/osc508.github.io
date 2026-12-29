import { readFileSync } from "node:fs";
import { Frame } from "../components/frame.jsx";
import { latestPost } from "../lib/latest-post.mjs";
import { renderSpec } from "../lib/render-spec.mjs";
import { latest } from "../lib/versions.mjs";

const title = "OSC 508: Terminal Accessibility Tree";
const description = "A draft escape sequence protocol that lets terminal programs describe their interface to screen readers and AI agents.";
export const metadata = { title, description, openGraph: { title, description, type: "website", url: "/" } };

export default function Page() {
  const source = readFileSync("content/landing.md", "utf8").replaceAll("{latest}", latest).replace("{latest post}", latestPost);
  const { html, toc } = renderSpec(source, { isNew: true, isLanding: true });
  return (
    <Frame here="/" sections={toc}>
      <main id="main" tabIndex={-1} className="home" dangerouslySetInnerHTML={{ __html: html }} />
    </Frame>
  );
}
