import { Header } from "../../components/header.jsx";
import { latest } from "../../lib/versions.mjs";

const url = `/spec/${latest}/`;
export const metadata = { title: "OSC 508 spec", alternates: { canonical: url } };

// GitHub Pages can't redirect. The script keeps the #section of the many links to /spec/.
export default function Page() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `location.replace(${JSON.stringify(url)} + location.hash)` }} />
      <noscript><meta httpEquiv="refresh" content={`0; url=${url}`} /></noscript>
      <Header />
      <main id="main" className="wrap home">
        <h1>OSC 508 spec</h1>
        <p>The latest version is <a href={url}>{latest}</a>.</p>
      </main>
    </>
  );
}
