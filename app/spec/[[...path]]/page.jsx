// The spec was at /spec/ until December 2026. Every page that was there leads to the same one under /specification/.
import { Redirect, redirectMetadata } from "../../../components/redirect.jsx";
import { latest, versions } from "../../../lib/versions.mjs";

const title = "OSC 508 spec";
const target = async (params) => `/specification/${(await params).path?.[0] ?? latest}/`;

export const dynamicParams = false;
export const generateStaticParams = () => [[], ["history"], ...versions.map((version) => [version])].map((path) => ({ path }));
export const generateMetadata = async ({ params }) => redirectMetadata(title, await target(params));

export default async function Page({ params }) {
  const url = await target(params);
  return <Redirect title={title} url={url}><p>This page has moved to <a href={url}>{url}</a>.</p></Redirect>;
}
