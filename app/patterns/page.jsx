import { Frame } from "../../components/frame.jsx";
import Article, { title, description } from "../../content/patterns.mdx";

export const metadata = { title: `${title}: OSC 508`, description, openGraph: { title, description, type: "website", url: "/patterns/" } };

export default function Page() {
  return (
    <Frame here="/patterns/">
      <main id="main" tabIndex={-1} className="home example"><Article /></main>
    </Frame>
  );
}
