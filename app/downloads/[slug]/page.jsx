import { articles } from "../../../components/articles.jsx";

const pages = articles("downloads", (slug) => import(`../../../content/downloads/${slug}.mdx`));

export const dynamicParams = false;
export const generateStaticParams = pages.params;
export const generateMetadata = pages.metadata;
export default pages.Page;
