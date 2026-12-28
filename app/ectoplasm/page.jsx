// The Ectoplasm page was at /ectoplasm/ until December 2026.
import { Redirect, redirectMetadata } from "../../components/redirect.jsx";

const title = "Ectoplasm";
const url = "/downloads/ectoplasm/";

export const metadata = redirectMetadata(title, url);

export default function Page() {
  return <Redirect title={title} url={url}><p>This page has moved to <a href={url}>{url}</a>.</p></Redirect>;
}
