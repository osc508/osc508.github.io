import { Frame } from "../../components/frame.jsx";
import Article, { title, description } from "../../content/downloads.mdx";
import { alternates } from "../../lib/alternates.mjs";
import { openGraph } from "../../lib/open-graph.mjs";

export const metadata = { title: `${title}: OSC 508`, description, alternates: alternates("/downloads/"), openGraph: openGraph({ title, description, type: "article", url: "/downloads/" }) };

export default function Page() {
  return (
    <Frame here="/downloads/">
      <main id="main" tabIndex={-1} className="home example"><Article /></main>
    </Frame>
  );
}
