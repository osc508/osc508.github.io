import { alternates } from "../lib/alternates.mjs";
import { openGraph } from "../lib/open-graph.mjs";

// A link rather than an import, because the library docs at /rust/, /go/ and /typescript/ use this file too.
// Browsers keep it for a while, so raise the number when it changes.
const stylesheet = "/assets/site.css?v=44";

export const metadata = {
  metadataBase: new URL("https://osc508.github.io"),
  icons: {
    icon: [
      { url: "/assets/tab-icon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/assets/tab-icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
    apple: "/assets/touch-icon.png",
  },
  alternates: alternates(),
  openGraph: openGraph({ type: "website" }),
  twitter: { card: "summary_large_image" },
};

export default function Layout({ children }) {
  return (
    <html lang="en">
      <head><link rel="stylesheet" href={stylesheet} /></head>
      <body>
        {children}
      </body>
    </html>
  );
}
