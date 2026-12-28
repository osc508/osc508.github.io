import { Frame } from "../../../components/frame.jsx";
import { dateOf, latest, versions } from "../../../lib/versions.mjs";

const title = "OSC 508 spec: version history";
const description = "Every version of the OSC 508 draft specification.";
export const metadata = { title, description, openGraph: { title, description, type: "website", url: "/specification/history/" } };

export default function Page() {
  return (
    <Frame here="/specification/history/">
      <main id="main" tabIndex={-1} className="home">
        <h1>{title}</h1>
        <ul>
          {versions.map((version) => (
            <li key={version}><a href={`/specification/${version}/`}>{version}</a>, {dateOf(version)}{version === latest && " (latest)"}</li>
          ))}
        </ul>
      </main>
    </Frame>
  );
}
