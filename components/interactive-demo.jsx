"use client";
import { useEffect, useReducer, useRef, useState } from "react";
import { cols, Program } from "../lib/demo-program.mjs";
import { pretty, Terminal } from "../lib/demo-terminal.mjs";

function start() {
  const terminal = new Terminal();
  const program = new Program((data) => terminal.write(data));
  terminal.answer(program);
  return { terminal, program };
}

// The tree as real controls. They're invisible, and each is on top of the cells that its bounds name, so assistive
// technology gets the program's interface from its OSC 508 tree, as it does from a terminal.
function Node({ id, terminal, onAction, onEdit }) {
  const node = terminal.nodes.get(id);
  const [col, row, width, height] = node.bounds ?? [];
  const props = {
    "data-node": id,
    "aria-label": node.label,
    "aria-description": node.description,
    tabIndex: id === terminal.focus ? 0 : -1,
    style: node.bounds && { left: `${col}ch`, top: `${row}lh`, width: `${width}ch`, height: `${height}lh` },
  };
  if (node.role === "textbox") {
    const edit = ({ currentTarget: input }) => onEdit(input.value, input.selectionStart);
    return (
      <input {...props} type="text" autoComplete="off" value={node.value ?? ""} onChange={edit} onSelect={edit}
        onFocus={() => id !== terminal.focus && onAction(id, "focus")} />
    );
  }
  if (node.role === "status") return <div role="status">{node.value}</div>;
  if (node.role === "option") {
    return <div {...props} role="option" aria-selected={node.selected} aria-checked={node.checked} aria-posinset={node.pos} aria-setsize={node.size} onClick={() => onAction(id, "click")} />;
  }
  return (
    <div {...props} role={node.role} tabIndex={id === terminal.focus ? 0 : undefined}>
      {node.children?.map((child) => <Node key={child} id={child} terminal={terminal} onAction={onAction} onEdit={onEdit} />)}
    </div>
  );
}

// JSON with the colours that the site's code blocks have.
const Json = ({ text }) => text.split(/("(?:[^"\\]|\\.)*":?|\b(?:true|false|null)\b|-?\d[\d.e+-]*)/).map((part, i) => {
  // Every other part is what the pattern found. Names have no colour.
  if (i % 2 === 0 || part.endsWith('":')) return part;
  return <span key={i} className={part[0] === '"' ? "string" : /\d/.test(part) ? "number" : "word"}>{part}</span>;
});

export function InteractiveDemo() {
  const [{ terminal, program }, restart] = useReducer(start, undefined, start);
  const [, setTurn] = useState(0);
  const screen = useRef(null);

  // Passes the program what the terminal has to say, and shows the result.
  function settle() {
    terminal.answer(program);
    setTurn((turn) => turn + 1);
  }

  // The keyboard focus follows the program's, but only once the reader is in the program.
  useEffect(() => {
    const focused = screen.current.querySelector(`[data-node="${terminal.focus}"]`);
    if (screen.current.contains(document.activeElement) && document.activeElement !== focused) focused?.focus({ preventScroll: true });
  });

  function onKeyDown(event) {
    // Tab isn't the program's, so it always leads out.
    if (event.ctrlKey || event.metaKey || event.altKey || event.nativeEvent.isComposing) return;
    if (!program.key(event.key.length === 1 ? event.key.toLowerCase() : event.key)) return;
    event.preventDefault();
    settle();
  }

  function onAction(id, action) {
    terminal.act(id, action);
    settle();
  }

  function onEdit(message, caret) {
    if (message === program.message && caret === program.caret) return;
    program.edit(message, caret);
    settle();
  }

  const { chunks, json } = terminal.update;
  const size = chunks.reduce((sum, { params, payload }) => sum + `\x1b]508;${params};${payload}\x1b\\`.length, 0);
  return (
    <div className="demo">
      <section className="block" aria-labelledby="program">
        <div className="strip"><h2 id="program">Program</h2><button type="button" className="copy" onClick={restart}>Restart</button></div>
        <div className="screen" ref={screen} onKeyDown={onKeyDown} style={{ "--cols": cols }}>
          <div className="cells">
            <pre aria-hidden="true">{program.draw().map((row, i) => <div key={i}>{row.map(([text, style], j) => <span key={j} className={style}>{text}</span>)}</div>)}</pre>
            <div className="nodes"><Node key={terminal.root} id={terminal.root} terminal={terminal} onAction={onAction} onEdit={onEdit} /></div>
          </div>
        </div>
      </section>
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
