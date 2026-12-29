import { Frame } from "../../../components/frame.jsx";
import { changesIn } from "../../../lib/version-changes.mjs";
import { dateOf, latest, versions } from "../../../lib/versions.mjs";
import { alternates } from "../../../lib/alternates.mjs";
import { openGraph } from "../../../lib/open-graph.mjs";

const title = "OSC 508 spec: version history";
const description = "Every version of the OSC 508 draft specification, and what changed in each.";
export const metadata = { title, description, alternates: alternates("/specification/history/"), openGraph: openGraph({ title, description, type: "website", url: "/specification/history/" }) };

export default function Page() {
  return (
    <Frame here="/specification/history/">
      <main id="main" tabIndex={-1} className="home">
        <h1>{title}</h1>
        <p><a href={`/specification/${latest}/#appendix-c-changes`}>Appendix C of the latest version</a> lists the changes in full.</p>
        <ul>
          {versions.map((version) => (
            <li key={version}>
              <a href={`/specification/${version}/`}>{version}</a>, {dateOf(version)}{version === latest && " (latest)"}<br />
              {changesIn(version)}
            </li>
          ))}
        </ul>
      </main>
    </Frame>
  );
}
