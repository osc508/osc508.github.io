import { Frame } from "../../components/frame.jsx";
import Article, { title, description } from "../../content/downloads.mdx";

export const metadata = { title: `${title}: OSC 508`, description, openGraph: { title, description, type: "article", url: "/downloads/" } };

export default function Page() {
  return (
    <Frame here="/downloads/">
      <main id="main" tabIndex={-1} className="home example"><Article /></main>
    </Frame>
  );
}
