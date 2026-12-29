import { articles } from "../../../components/articles.jsx";

const pages = articles("agents", (slug) => import(`../../../content/agents/${slug}.mdx`));

export const dynamicParams = false;
export const generateStaticParams = pages.params;
export const generateMetadata = pages.metadata;
export default pages.Page;
