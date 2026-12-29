import { alternates } from "../lib/alternates.mjs";
import { Header } from "./header.jsx";

export const redirectMetadata = (title, url) => ({ title, alternates: alternates(url) });

// GitHub Pages can't redirect, so this is a page that does. The script keeps the #section of the link.
export function Redirect({ title, url, children }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `location.replace(${JSON.stringify(url)} + location.hash)` }} />
      <noscript><meta httpEquiv="refresh" content={`0; url=${url}`} /></noscript>
      <Header />
      <main id="main" tabIndex={-1} className="wrap home">
        <h1>{title}</h1>
        {children}
      </main>
    </>
  );
}
