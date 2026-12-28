import { Contents } from "../../../components/contents.jsx";
import { Header } from "../../../components/header.jsx";
import { renderSpec } from "../../../lib/render-spec.mjs";
import { latest, read, versions } from "../../../lib/versions.mjs";

export const dynamicParams = false;
export const generateStaticParams = () => versions.map((version) => ({ version }));

export async function generateMetadata({ params }) {
  const { version } = await params;
  // Titles have included the version since 0.3.18.
  const { title: heading } = renderSpec(read(version));
  const title = heading.endsWith(` v${version}`) ? heading : `${heading} ${version} (draft)`;
  return {
    title,
    description: "The draft specification of OSC 508, a protocol for terminal programs to send a semantic tree of their interface to the terminal.",
    // Keeps outdated versions out of search results.
    robots: version === latest ? undefined : "noindex",
    openGraph: { title, type: "article", url: `/specification/${version}/` },
  };
}

const outdated = `<p class="notice"><strong>This version is outdated.</strong> The latest is <a href="/specification/${latest}/">${latest}</a>.</p>`;

export default async function Page({ params }) {
  const { version } = await params;
  const spec = renderSpec(read(version), { isNew: version === latest });
  const html = version === latest ? spec.html : spec.html.replace("</h1>", `</h1>\n${outdated}`);
  return (
    <>
      <Header page={version === latest ? "/specification/" : undefined} />
      <div className="wrap spec">
        <Contents sections={spec.toc} />
        <main id="main" className="doc" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      <footer><div className="wrap">
        <p><a href={`/specification/${version}/osc508.md`}>This document as Markdown</a></p>
        <p><a href="/specification/history/">Version history</a></p>
      </div></footer>
    </>
  );
}
