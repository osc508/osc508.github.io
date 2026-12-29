import { articles } from "../../../components/articles.jsx";

const pages = articles("blog", (slug) => import(`../../../content/blog/${slug}.mdx`));

export const dynamicParams = false;
export const generateStaticParams = pages.params;
export const generateMetadata = pages.metadata;
export default pages.Page;
