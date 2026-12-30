import { articles } from "../../../components/articles.jsx";
import { Redirect, redirectMetadata } from "../../../components/redirect.jsx";
import { moved } from "../../../lib/moved-examples.mjs";

const load = (slug) => import(`../../../content/examples/${slug}.mdx`);
const pages = articles("examples", load, { contents: true });

// Where an example that has moved is now. Nothing for the others.
async function target(params) {
  const slug = moved[(await params).slug];
  return slug && { title: (await load(slug)).title, url: `/examples/${slug}/` };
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
