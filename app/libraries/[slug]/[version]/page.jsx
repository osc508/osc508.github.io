import { Reference } from "../../../../components/reference.jsx";
import { LANGS, addresses, metadata, overviewTitle, versionAt } from "../../../../lib/api.mjs";

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(LANGS).flatMap((slug) => addresses(slug).map((version) => ({ slug, version })));

export async function generateMetadata({ params }) {
  const { slug: lang, version: at } = await params;
  const description = `Every function and type in version ${versionAt(lang, at)} of the OSC 508 library for ${LANGS[lang]}.`;
  return metadata(lang, at, undefined, { title: overviewTitle(lang, at), description, type: "website" });
}

export default async function Page({ params }) {
  const { slug, version } = await params;
  return <Reference lang={slug} at={version} />;
}
