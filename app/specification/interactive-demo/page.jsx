import { Frame } from "../../../components/frame.jsx";
import { InteractiveDemo } from "../../../components/interactive-demo.jsx";
import { latest } from "../../../lib/versions.mjs";
import { alternates } from "../../../lib/alternates.mjs";
import { openGraph } from "../../../lib/open-graph.mjs";

const title = "Interactive demo of the OSC 508 specification";
const description = "Use a terminal program in your browser, and see the OSC 508 messages it sends as you go.";
export const metadata = { title, description, alternates: alternates("/specification/interactive-demo/"), openGraph: openGraph({ title, description, type: "website", url: "/specification/interactive-demo/" }) };

export default function Page() {
  return (
    <Frame here="/specification/interactive-demo/">
      <main id="main" tabIndex={-1} className="home wide">
        <h1>{title}</h1>
        <p>This is a small terminal program for making a commit. Each time its screen changes, it sends the terminal an OSC 508 message that says what's different. Use the program to see each message, as it was sent and decoded.</p>
        <ul>
          <li><kbd>↑</kbd> and <kbd>↓</kbd> move through the files, and <kbd>Space</kbd> stages one.</li>
          <li><kbd>C</kbd> goes to the commit message. <kbd>Enter</kbd> commits, and <kbd>Esc</kbd> goes back to the files.</li>
          <li><kbd>Tab</kbd> leaves the program.</li>
        </ul>
        <InteractiveDemo />
        <p>The first message has the whole tree. The ones after it only have the elements that changed, and a key that changes nothing sends nothing. The terminal can ask for the whole tree again at any time. The spec covers all this under <a href={`/specification/${latest}/#8-updates`}>Updates</a>.</p>
        <p>Every message has <code>k</code>, the session key. The terminal gave it to the program at the start, so it can tell the program's messages from ones in a file or a log that's only printed. It's always the same on this page, but a real terminal chooses a random one for each session.</p>
        <p>The messages come from the <a href="/libraries/typescript/">TypeScript library</a>, running in this page. If you use a screen reader, what it reads in the program comes from the tree in those messages too.</p>
      </main>
    </Frame>
  );
}
