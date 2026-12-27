import { Block } from "./components/example.jsx";
import { slug } from "./lib/render-spec.mjs";

// Headings get the same anchors as the spec's. They have to be plain text.
const h2 = ({ children }) => <h2 id={slug(children)}>{children}</h2>;
const h3 = ({ children }) => <h3 id={slug(children)}>{children}</h3>;

export const useMDXComponents = () => ({ h2, h3, pre: Block });
