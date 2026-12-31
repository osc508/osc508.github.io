// The pages of a folder in content that has an MDX file for each, such as content/examples.
import { readdirSync, readFileSync } from "node:fs";
import { alternates } from "../lib/alternates.mjs";
import { openGraph } from "../lib/open-graph.mjs";
import { slug as anchor } from "../lib/render-spec.mjs";
import { Frame } from "./frame.jsx";

// The page's sections, from its ## headings, each with its own ### ones. They're plain text, and code blocks can have lines that look like them.
function sections(file) {
  const all = [];
  for (const [, level, html] of readFileSync(file, "utf8").replace(/^```[^]*?^```/gm, "").matchAll(/^(###?) (.+)$/gm)) {
    const section = { id: anchor(html.trim()), html: html.trim(), sections: [] };
    (level === "##" ? all : all.at(-1).sections).push(section);
  }
  return all;
}

// A page can export an image, with its url, width, height and alt, for links to it that are shared. Without one it has the same picture as the rest of the site.
// With contents, the pages get a list of their sections beside them, like the spec.
export function articles(folder, load, { contents = false } = {}) {
  return {
    params: () => readdirSync(`content/${folder}`).filter((file) => file.endsWith(".mdx")).map((file) => ({ slug: file.slice(0, -".mdx".length) })),
    async metadata({ params }) {
      const { slug } = await params;
      const { title, description, image } = await load(slug);
      return { title: `${title}: OSC 508`, description, alternates: alternates(`/${folder}/${slug}/`), openGraph: openGraph({ title, description, type: "article", url: `/${folder}/${slug}/`, ...(image && { images: [image] }) }) };
    },
    async Page({ params }) {
      const { slug } = await params;
      const { default: Article } = await load(slug);
      return (
        <Frame here={`/${folder}/${slug}/`} sections={contents ? sections(`content/${folder}/${slug}.mdx`) : []}>
          <main id="main" tabIndex={-1} className="home example"><Article /></main>
        </Frame>
      );
    },
  };
}
