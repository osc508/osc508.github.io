import { Frame } from "../../components/frame.jsx";
import Article, { title, description } from "../../content/libraries.mdx";

export const metadata = { title: `${title}: OSC 508`, description, openGraph: { title, description, type: "website", url: "/libraries/" } };

export default function Page() {
  return (
    <Frame here="/libraries/">
      <main id="main" tabIndex={-1} className="home example"><Article /></main>
    </Frame>
  );
}
