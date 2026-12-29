// The examples don't have a list of their own. The patterns link to them.
import { Redirect, redirectMetadata } from "../../components/redirect.jsx";

const title = "Patterns";
const url = "/patterns/";

export const metadata = redirectMetadata(title, url);

export default function Page() {
  return <Redirect title={title} url={url}><p>The examples are listed with <a href={url}>the patterns</a>.</p></Redirect>;
}
