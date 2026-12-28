import { Redirect, redirectMetadata } from "../../components/redirect.jsx";
import { latest } from "../../lib/versions.mjs";

const title = "OSC 508 spec";
const url = `/specification/${latest}/`;
export const metadata = redirectMetadata(title, url);

export default function Page() {
  return <Redirect title={title} url={url}><p>The latest version is <a href={url}>{latest}</a>.</p></Redirect>;
}
