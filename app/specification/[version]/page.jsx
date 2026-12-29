import { Frame } from "../../../components/frame.jsx";
import { renderSpec } from "../../../lib/render-spec.mjs";
import { latest, read, versions } from "../../../lib/versions.mjs";
import { alternates } from "../../../lib/alternates.mjs";
import { openGraph } from "../../../lib/open-graph.mjs";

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
    ...(version === latest ? { alternates: alternates(`/specification/${version}/`) } : { robots: "noindex" }),
    openGraph: openGraph({ title, type: "article", url: `/specification/${version}/` }),
  };
}

const outdated = `<p class="notice"><strong>This version is outdated.</strong> The latest is <a href="/specification/${latest}/">${latest}</a>.</p>`;

export default async function Page({ params }) {
  const { version } = await params;
  const spec = renderSpec(read(version), { isNew: version === latest });
  const html = version === latest ? spec.html : spec.html.replace("</h1>", `</h1>\n${outdated}`);
  return (
    <Frame here={`/specification/${version}/`} sections={spec.toc}>
      <main id="main" tabIndex={-1} className="doc" dangerouslySetInnerHTML={{ __html: html }} />
    </Frame>
  );
}
