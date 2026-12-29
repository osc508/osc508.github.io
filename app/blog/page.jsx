import { Frame } from "../../components/frame.jsx";
import Article, { title, description } from "../../content/blog.mdx";
import { alternates } from "../../lib/alternates.mjs";

export const metadata = { title: `${title}: OSC 508`, description, alternates: alternates("/blog/"), openGraph: { title, description, type: "website", url: "/blog/" } };

export default function Page() {
  return (
    <Frame here="/blog/">
      <main id="main" tabIndex={-1} className="home example"><Article /></main>
    </Frame>
  );
}
