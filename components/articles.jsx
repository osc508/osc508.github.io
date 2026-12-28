// The pages of a folder in content that has an MDX file for each, such as content/examples.
import { readdirSync, readFileSync } from "node:fs";
import { slug as anchor } from "../lib/render-spec.mjs";
import { Contents } from "./contents.jsx";
import { Header } from "./header.jsx";

// The page's sections, from its ## headings. They're plain text, and code blocks can have lines that look like them.
const sections = (file) => readFileSync(file, "utf8").replace(/^```[^]*?^```/gm, "")
  .match(/^## .+$/gm)?.map((line) => line.slice(3).trim()).map((html) => ({ id: anchor(html), html })) ?? [];

// With contents, the pages get a list of their sections beside them, like the spec.
export function articles(folder, load, { contents = false } = {}) {
  return {
    params: () => readdirSync(`content/${folder}`).filter((file) => file.endsWith(".mdx")).map((file) => ({ slug: file.slice(0, -".mdx".length) })),
    async metadata({ params }) {
      const { slug } = await params;
      const { title, description } = await load(slug);
      return { title: `${title}: OSC 508`, description, openGraph: { title, description, type: "article", url: `/${folder}/${slug}/` } };
    },
    async Page({ params }) {
      const { slug } = await params;
      const { default: Article } = await load(slug);
      if (contents) return (
        <>
          <Header />
          <div className="wrap spec">
            <Contents sections={sections(`content/${folder}/${slug}.mdx`)} />
            <main id="main" className="home example"><Article /></main>
          </div>
        </>
      );
      return (
        <>
          <Header />
          <main id="main" className="wrap home example"><Article /></main>
        </>
      );
    },
  };
}
