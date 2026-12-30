import { articles } from "../../../components/articles.jsx";
import { Redirect, redirectMetadata } from "../../../components/redirect.jsx";
import { moved } from "../../../lib/moved-examples.mjs";

const load = {
  examples: (slug) => import(`../../../content/examples/${slug}.mdx`),
  patterns: (slug) => import(`../../../content/patterns/${slug}.mdx`),
};
const pages = articles("examples", load.examples, { contents: true });

// Where an example that has moved is now. Nothing for the others.
async function target(params) {
  const url = moved[(await params).slug];
  if (!url) return undefined;
  const [, folder, slug] = url.split("/");
  return { title: (await load[folder](slug)).title, url };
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
