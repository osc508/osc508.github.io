import { Frame } from "../../components/frame.jsx";
import Article, { title, description } from "../../content/patterns.mdx";
import { alternates } from "../../lib/alternates.mjs";
import { openGraph } from "../../lib/open-graph.mjs";

export const metadata = { title: `${title}: OSC 508`, description, alternates: alternates("/patterns/"), openGraph: openGraph({ title, description, type: "website", url: "/patterns/" }) };

export default function Page() {
  return (
    <Frame here="/patterns/">
      <main id="main" tabIndex={-1} className="home example"><Article /></main>
    </Frame>
  );
}
