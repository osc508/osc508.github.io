import { readdirSync } from "node:fs";
import { Header } from "../../../components/header.jsx";

export const dynamicParams = false;
export const generateStaticParams = () =>
  readdirSync("content/examples").filter((file) => file.endsWith(".mdx")).map((file) => ({ slug: file.slice(0, -".mdx".length) }));

const load = async (params) => import(`../../../content/examples/${(await params).slug}.mdx`);

export async function generateMetadata({ params }) {
  const { title, description } = await load(params);
  const { slug } = await params;
  return {
    title: `${title}: OSC 508 examples`,
    description,
    openGraph: { title, description, type: "article", url: `/examples/${slug}/` },
  };
}

export default async function Page({ params }) {
  const { default: Example } = await load(params);
  return (
    <>
      <Header />
      <main id="main" className="wrap home example"><Example /></main>
    </>
  );
}
