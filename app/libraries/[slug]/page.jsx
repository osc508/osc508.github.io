import { articles } from "../../../components/articles.jsx";

const pages = articles("libraries", (slug) => import(`../../../content/libraries/${slug}.mdx`));

export const dynamicParams = false;
export const generateStaticParams = pages.params;
export const generateMetadata = pages.metadata;
export default pages.Page;
