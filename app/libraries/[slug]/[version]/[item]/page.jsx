import { Reference } from "../../../../../components/reference.jsx";
import { LANGS, pages, plainSummary, url, versions } from "../../../../../lib/api.mjs";

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(LANGS).flatMap((slug) => versions(slug).flatMap((version) => pages(slug, version).map((page) => ({ slug, version, item: page.slug }))));

export async function generateMetadata({ params }) {
  const { slug: lang, version, item } = await params;
  const page = pages(lang, version).find(({ slug }) => slug === item);
  const title = `${page.name} (${LANGS[lang]} ${version})`;
  const description = plainSummary(page.summary) || `${page.name} in the OSC 508 library for ${LANGS[lang]}.`;
  return { title: `${title}: OSC 508`, description, robots: version === versions(lang)[0] ? undefined : "noindex", openGraph: { title, description, type: "article", url: url(lang, version, item) } };
}

export default async function Page({ params }) {
  const { slug, version, item } = await params;
  return <Reference lang={slug} version={version} slug={item} />;
}
