import { readFileSync } from "node:fs";
import { Frame } from "../components/frame.jsx";
import { LandingDemo } from "../components/landing-demo.jsx";
import { latestPost } from "../lib/latest-post.mjs";
import { renderSpec } from "../lib/render-spec.mjs";
import { latest } from "../lib/versions.mjs";
import { alternates } from "../lib/alternates.mjs";
import { openGraph } from "../lib/open-graph.mjs";

const title = "OSC 508: Terminal Accessibility Tree";
const description = "A draft escape sequence protocol that lets terminal programs describe their interface to screen readers and AI agents.";
export const metadata = { title, description, alternates: alternates("/"), openGraph: openGraph({ title, description, type: "website", url: "/" }) };

export default function Page() {
  const source = readFileSync("content/landing.md", "utf8").replaceAll("{latest}", latest).replace("{latest post}", latestPost);
  const { html, toc } = renderSpec(source, { isNew: true, isLanding: true });
  // The demo is a component, so it goes between two pieces of HTML.
  const [before, after] = html.split("<p>{demo}</p>");
  return (
    <Frame here="/" sections={toc}>
      <main id="main" tabIndex={-1} className="home">
        <div className="part" dangerouslySetInnerHTML={{ __html: before }} />
        <LandingDemo />
        <div className="part" dangerouslySetInnerHTML={{ __html: after }} />
      </main>
    </Frame>
  );
}
