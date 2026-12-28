import { articles } from "../../../components/articles.jsx";

const pages = articles("patterns", (slug) => import(`../../../content/patterns/${slug}.mdx`), { contents: true });

export const dynamicParams = false;
export const generateStaticParams = pages.params;
export const generateMetadata = pages.metadata;
export default pages.Page;
