"use client";
import { pretty } from "../lib/demo-terminal.mjs";
import { DemoProgram, useDemo } from "./demo-program.jsx";

// JSON with the colours that the site's code blocks have.
const Json = ({ text }) => text.split(/("(?:[^"\\]|\\.)*":?|\b(?:true|false|null)\b|-?\d[\d.e+-]*)/).map((part, i) => {
  // Every other part is what the pattern found. Names have no colour.
  if (i % 2 === 0 || part.endsWith('":')) return part;
  return <span key={i} className={part[0] === '"' ? "string" : /\d/.test(part) ? "number" : "word"}>{part}</span>;
});

export function InteractiveDemo() {
  const demo = useDemo();
  const { terminal, settle } = demo;
  const { chunks, json } = terminal.update;
  const size = chunks.reduce((sum, { params, payload }) => sum + `\x1b]508;${params};${payload}\x1b\\`.length, 0);
  return (
    <div className="demo">
      <DemoProgram demo={demo} />
      <section className="block" aria-labelledby="payload">
        <div className="strip"><h2 id="payload">OSC 508 payload</h2><span>{size.toLocaleString("en")} bytes</span></div>
        <pre className="code raw" tabIndex={0} role="group" aria-labelledby="payload">
          {chunks.map(({ params, payload }, i) => <div key={i}><b>ESC ] 508 ;</b> {params} <b>;</b> <span className="string">{payload}</span> <b>ESC \</b></div>)}
        </pre>
      </section>
      <section className="block decoded" aria-labelledby="decoded">
        <div className="strip"><h2 id="decoded">Decoded payload</h2><span className="kind">{json.full ? "Whole tree" : "Only changes"}</span><button type="button" className="copy" onClick={() => { terminal.demand(); settle(); }}>Ask for whole tree</button></div>
        <pre className="code" tabIndex={0} role="group" aria-labelledby="decoded"><code><Json text={pretty(json)} /></code></pre>
      </section>
    </div>
  );
}
