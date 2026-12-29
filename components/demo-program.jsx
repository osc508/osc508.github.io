"use client";
// The program of the interactive demo, with real controls on top of it. The demo's own page and the landing page have it.
import { useEffect, useReducer, useRef, useState } from "react";
import { cols, Program } from "../lib/demo-program.mjs";
import { Terminal } from "../lib/demo-terminal.mjs";

function start() {
  const terminal = new Terminal();
  const program = new Program((data) => terminal.write(data));
  terminal.answer(program);
  return { terminal, program };
}

export function useDemo() {
  const [{ terminal, program }, restart] = useReducer(start, undefined, start);
  const [, setTurn] = useState(0);

  // Passes the program what the terminal has to say, and shows the result.
  function settle() {
    terminal.answer(program);
    setTurn((turn) => turn + 1);
  }

  return { terminal, program, restart, settle };
}

// VoiceOver doesn't read whether an option is checked, so it's in the name.
const state = (node) => (node.checked ? "checked" : "not checked");

// Text that's read when it changes. It's empty for a moment first, because VoiceOver in Safari reads the old text when a
// new one takes its place.
function Status({ text = "", ...props }) {
  const [shown, setShown] = useState(text);
  useEffect(() => {
    setShown("");
    const timer = setTimeout(() => setShown(text), 100);
    return () => clearTimeout(timer);
  }, [text]);
  return <div {...props} role="status">{shown}</div>;
}

// The tree as real controls. They're invisible, and each is on top of the cells that its bounds name, so assistive
// technology gets the program's interface from its OSC 508 tree, as it does from a terminal.
function Node({ id, terminal, onAction, onEdit, onStray }) {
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
    const edit = ({ currentTarget: input, type }) => {
      // A screen reader can put the focus here by itself, which isn't news to the program until the user types.
      if (id !== terminal.focus && type !== "change") return;
      if (id !== terminal.focus) onAction(id, "focus");
      onEdit(input.value, input.selectionStart);
    };
    return (
      <input {...props} type="text" autoComplete="off" value={node.value ?? ""} onChange={edit} onSelect={edit}
        onFocus={onStray} onClick={() => id !== terminal.focus && onAction(id, "focus")} />
    );
  }
  if (node.role === "status") return <Status text={node.value} />;
  if (node.role === "option") {
    return <div {...props} role="option" aria-label={`${node.label}, ${state(node)}`} aria-posinset={node.pos} aria-setsize={node.size} onClick={() => onAction(id, "click")} />;
  }
  return (
    <div {...props} role={node.role} tabIndex={id === terminal.focus ? 0 : undefined}>
      {node.children?.map((child) => <Node key={child} id={child} terminal={terminal} onAction={onAction} onEdit={onEdit} onStray={onStray} />)}
    </div>
  );
}

export function DemoProgram({ demo: { terminal, program, restart, settle }, title = "Program", heading: Title = "h2" }) {
  const screen = useRef(null);
  const lastKey = useRef(-Infinity);

  const focusedNode = () => screen.current.querySelector(`[data-node="${terminal.focus}"]`);

  // The keyboard focus follows the program's, but only once the reader is in the program.
  function follow() {
    const focused = focusedNode();
    if (screen.current.contains(document.activeElement) && document.activeElement !== focused) focused?.focus({ preventScroll: true });
  }
  useEffect(follow);

  // VoiceOver can move the focus to the message right after a key such as End, which only the program should do.
  function onStray({ timeStamp }) {
    if (timeStamp - lastKey.current < 500) follow();
  }

  function onKeyDown(event) {
    // Tab isn't the program's, so it always leads out.
    if (event.ctrlKey || event.metaKey || event.altKey || event.nativeEvent.isComposing) return;
    // Text typed in the message is for the message, even if the program doesn't have its focus there yet.
    if (event.target.tagName === "INPUT" && !program.writing && event.key.length === 1) return;
    lastKey.current = event.timeStamp;
    if (!program.key(event.key.length === 1 ? event.key.toLowerCase() : event.key)) return;
    event.preventDefault();
    settle();
  }

  // Says when the option that has the focus is checked or unchecked, because a name that changes isn't read again.
  const current = terminal.nodes.get(terminal.focus);
  const [said, setSaid] = useState("");
  const before = useRef(current);
  useEffect(() => {
    const changed = before.current.id === current.id && before.current.checked !== current.checked;
    if (changed || before.current.id !== current.id) setSaid(changed ? state(current) : "");
    before.current = current;
  });

  function onAction(id, action) {
    terminal.act(id, action);
    settle();
  }

  function onEdit(message, caret) {
    if (message === program.message && caret === program.caret) return;
    program.edit(message, caret);
    settle();
  }

  return (
    <section className="block" aria-labelledby="program">
      <div className="strip">
        <Title id="program">{title}</Title>
        <button type="button" className="copy" onClick={() => focusedNode()?.focus()}>Focus</button>
        <button type="button" className="copy" onClick={restart}>Restart</button>
      </div>
      <div className="screen" ref={screen} onKeyDown={onKeyDown} style={{ "--cols": cols }}>
        <div className="cells">
          <pre aria-hidden="true">{program.draw().map((row, i) => <div key={i}>{row.map(([text, style], j) => <span key={j} className={style}>{text}</span>)}</div>)}</pre>
          <div className="nodes"><Node key={terminal.root} id={terminal.root} terminal={terminal} onAction={onAction} onEdit={onEdit} onStray={onStray} /></div>
        </div>
      </div>
      <Status className="vh" text={said} />
    </section>
  );
}
