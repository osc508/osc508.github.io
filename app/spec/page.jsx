import { readFileSync } from "node:fs";
import { Contents } from "../../components/contents.jsx";
import { Header } from "../../components/header.jsx";
import { renderSpec } from "../../lib/render-spec.mjs";

const spec = renderSpec(readFileSync("content/osc508.md", "utf8"));
const title = `${spec.title} (draft)`;
export const metadata = {
  title,
  description: "The draft specification of OSC 508, a protocol for terminal programs to send a semantic tree of their interface to the terminal.",
  openGraph: { title, type: "article", url: "/spec/" },
};

export default function Page() {
  return (
    <>
      <Header page="/spec/" />
      <div className="wrap spec">
        <Contents sections={spec.toc} />
        <main id="main" className="doc" dangerouslySetInnerHTML={{ __html: spec.html }} />
      </div>
      <footer><div className="wrap"><p><a href="/spec/osc508.md">This document as Markdown</a></p></div></footer>
    </>
  );
}
