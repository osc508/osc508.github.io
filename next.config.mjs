import createMDX from "@next/mdx";

// The pages under /patterns/, /examples/ and /libraries/ are MDX, in content.
const withMDX = createMDX();

// Plain files in out/, which is all that GitHub Pages can serve.
export default withMDX({ output: "export", trailingSlash: true });
