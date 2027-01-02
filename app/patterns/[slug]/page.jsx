import { articles } from "../../../components/articles.jsx";
import { Redirect, redirectMetadata } from "../../../components/redirect.jsx";
import { moved } from "../../../lib/moved-patterns.mjs";

const load = (slug) => import(`../../../content/patterns/${slug}.mdx`);
const pages = articles("patterns", load, { contents: true });

// Where a pattern that has moved is now. Nothing for the others.
async function target(params) {
  const url = moved[(await params).slug];
  if (!url) return undefined;
  return { title: (await load(url.split("/")[2])).title, url };
}

export const dynamicParams = false;
export const generateStaticParams = () => [...pages.params(), ...Object.keys(moved).map((slug) => ({ slug }))];

export async function generateMetadata({ params }) {
  const to = await target(params);
  return to ? redirectMetadata(to.title, to.url) : pages.metadata({ params });
}

export default async function Page({ params }) {
  const to = await target(params);
  if (!to) return <pages.Page params={params} />;
  return <Redirect title={to.title} url={to.url}><p>This page has moved to <a href={to.url}>{to.url}</a>.</p></Redirect>;
}
