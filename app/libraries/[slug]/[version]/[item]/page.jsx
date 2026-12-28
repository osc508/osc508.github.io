import { Reference } from "../../../../../components/reference.jsx";
import { LANGS, addresses, metadata, pages, plainSummary, versionAt } from "../../../../../lib/api.mjs";

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(LANGS).flatMap((slug) => addresses(slug).flatMap((version) => pages(slug, version).map((page) => ({ slug, version, item: page.slug }))));

export async function generateMetadata({ params }) {
  const { slug: lang, version: at, item } = await params;
  const page = pages(lang, at).find(({ slug }) => slug === item);
  const title = `${page.name} (${LANGS[lang]} ${versionAt(lang, at)})`;
  const description = plainSummary(page.summary) || `${page.name} in the OSC 508 library for ${LANGS[lang]}.`;
  return metadata(lang, at, item, { title: `${title}: OSC 508`, name: title, description, type: "article" });
}

export default async function Page({ params }) {
  const { slug, version, item } = await params;
  return <Reference lang={slug} at={version} slug={item} />;
}
