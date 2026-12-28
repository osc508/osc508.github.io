import { Reference } from "../../../../components/reference.jsx";
import { LANGS, url, versions } from "../../../../lib/api.mjs";

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(LANGS).flatMap((slug) => versions(slug).map((version) => ({ slug, version })));

export async function generateMetadata({ params }) {
  const { slug: lang, version } = await params;
  const title = `${LANGS[lang]} API Reference ${version}`;
  const description = `Every function and type in version ${version} of the OSC 508 library for ${LANGS[lang]}.`;
  // Keeps outdated versions out of search results.
  return { title: `${title}: OSC 508`, description, robots: version === versions(lang)[0] ? undefined : "noindex", openGraph: { title, description, type: "website", url: url(lang, version) } };
}

export default async function Page({ params }) {
  const { slug, version } = await params;
  return <Reference lang={slug} version={version} />;
}
