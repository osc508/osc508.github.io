// The pages of a folder in content that has an MDX file for each, such as content/examples.
import { readdirSync } from "node:fs";
import { Header } from "./header.jsx";

export function articles(folder, load) {
  return {
    params: () => readdirSync(`content/${folder}`).filter((file) => file.endsWith(".mdx")).map((file) => ({ slug: file.slice(0, -".mdx".length) })),
    async metadata({ params }) {
      const { slug } = await params;
      const { title, description } = await load(slug);
      return { title: `${title}: OSC 508`, description, openGraph: { title, description, type: "article", url: `/${folder}/${slug}/` } };
    },
    async Page({ params }) {
      const { default: Article } = await load((await params).slug);
      return (
        <>
          <Header />
          <main id="main" className="wrap home example"><Article /></main>
        </>
      );
    },
  };
}
