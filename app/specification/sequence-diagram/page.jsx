import { Frame } from "../../../components/frame.jsx";
import { cols } from "../../../lib/demo-program.mjs";
import { pretty } from "../../../lib/demo-terminal.mjs";
import { record } from "../../../lib/message-sequence.mjs";
import { latest } from "../../../lib/versions.mjs";
import { alternates } from "../../../lib/alternates.mjs";
import { openGraph } from "../../../lib/open-graph.mjs";

const title = "OSC 508 example session sequence diagram";
const description = "Every escape code that a program and a terminal send each other, from when the program starts until it exits.";
export const metadata = { title, description, alternates: alternates("/specification/sequence-diagram/"), openGraph: openGraph({ title, description, type: "website", url: "/specification/sequence-diagram/" }) };

const names = { program: "Program", terminal: "Terminal", user: "User" };

// The arrow is only a drawing. Who sends the message to whom is also in the text, which narrow screens show instead.
function Message({ from, to, text, code, ordinary, json, size }) {
  return (
    <li className={`${from}-${to}${ordinary ? " ordinary" : ""}`}>
      <span className="way">{names[from]} to {names[to].toLowerCase()}: </span>
      <span className="text">{text}</span>
      {code && <> <code>{code}</code></>}
      <span className="arrow" aria-hidden="true" />
      {json && (
        <details>
          <summary>{json.full ? "Decoded tree" : "Decoded changes"} ({size.toLocaleString("en")} bytes as sent)</summary>
          <pre tabIndex={0} role="group" aria-label={json.full ? "Decoded tree" : "Decoded changes"}><code>{pretty(json)}</code></pre>
        </details>
      )}
    </li>
  );
}

const Screen = ({ label, rows }) => (
  <div className="demo-screen" role="img" aria-label={`The program's screen. ${label}`} style={{ "--cols": cols }}>
    <pre aria-hidden="true">{rows.map((row, i) => <div key={i}>{row.map(([text, style], j) => <span key={j} className={style}>{text}</span>)}</div>)}</pre>
  </div>
);

export default function Page() {
  return (
    <Frame here="/specification/sequence-diagram/">
      <main id="main" tabIndex={-1} className="home wide">
        <h1>{title}</h1>
        <p>This follows a small program for making a commit, from when it starts until it exits. It's the one in the <a href="/specification/interactive-demo/">interactive demo</a>, and the OSC 508 messages are recorded from it.</p>
        <div className="key">
          <p><span className="solid" aria-hidden="true" /> Solid arrows are OSC 508.</p>
          <p><span className="dashed" aria-hidden="true" /> Dashed ones are everything else.</p>
        </div>
        {record().map(({ name, text, messages, screen, after }) => (
          <section key={name} className={`stage${screen ? " pictured" : ""}`}>
            <h2>{name}</h2>
            <p>{text}</p>
            <div className="scene">
              <div className="lanes">
                <div className="heads" aria-hidden="true"><b>Program</b><b>Terminal</b><b>User</b></div>
                {/* Safari doesn't treat a list without bullets as a list, unless it has the role. */}
                <ol role="list">{messages.map((message, i) => <Message key={i} {...message} />)}</ol>
              </div>
              {screen && <Screen {...screen} />}
            </div>
            {after && <p>{after}</p>}
          </section>
        ))}
        <p>The spec has the details of <a href={`/specification/${latest}/#6-session-lifecycle`}>starting and stopping</a>, <a href={`/specification/${latest}/#8-updates`}>updates</a> and <a href={`/specification/${latest}/#9-actions`}>actions</a>, and <a href={`/specification/${latest}/#appendix-a-byte-reference`}>a list of every message</a>.</p>
      </main>
    </Frame>
  );
}
