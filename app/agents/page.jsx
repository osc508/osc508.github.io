// The agent skill is the only page for people who use AI agents, so there's no list of them.
import { Redirect, redirectMetadata } from "../../components/redirect.jsx";

const title = "Agent Skill";
const url = "/agents/skill/";

export const metadata = redirectMetadata(title, url);

export default function Page() {
  return <Redirect title={title} url={url}><p>The page for people who use AI agents is <a href={url}>the agent skill</a>.</p></Redirect>;
}
