import createMDX from "@next/mdx";

// The pages under /examples/ are MDX, in content/examples.
const withMDX = createMDX();

// Plain files in out/, which is all that GitHub Pages can serve.
export default withMDX({ output: "export", trailingSlash: true });
