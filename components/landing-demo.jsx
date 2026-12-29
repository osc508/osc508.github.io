"use client";
import { useEffect, useRef, useState } from "react";
import { lines, look, speech } from "../lib/demo-words.mjs";
import { DemoProgram, useDemo } from "./demo-program.jsx";

// The program, the tree it sends and what a screen reader makes of it, which all change together.
export function LandingDemo() {
  const demo = useDemo();
  const { terminal } = demo;
  const [said, setSaid] = useState(() => speech(undefined, look(terminal)));
  const before = useRef({ terminal, look: look(terminal) });
  useEffect(() => {
    const now = look(terminal);
    // Restart makes a new terminal.
    const words = speech(before.current.terminal === terminal ? before.current.look : undefined, now);
    if (words) setSaid(words);
    before.current = { terminal, look: now };
  });

  const { json } = terminal.update;
  const sent = new Set(json.full ? [] : json.nodes?.map(({ id }) => id));
  return (
    <div className="landing">
      <div className="demo">
        <DemoProgram demo={demo} title="TUI" heading="p" />
        <section className="block" aria-labelledby="tree">
          <div className="strip"><p id="tree">Accessibility tree</p>{sent.size > 0 && <span className="sent-key">Just sent</span>}</div>
          <pre className="tree">
            {lines(terminal).map(({ id, depth, role, label, states, description }) => (
              <div key={id} style={{ "--depth": depth }} className={[id === terminal.focus && "focus", sent.has(id) && "sent"].filter(Boolean).join(" ") || undefined}>
                <span className="role">{role}</span>{label && <> <span className="string">"{label}"</span></>}{states.length > 0 && `${label ? "," : ""} ${states.join(", ")}`}
                {description && <span className="description">description <span className="string">"{description}"</span></span>}
              </div>
            ))}
          </pre>
        </section>
        {/* This isn't a live region: a real screen reader already reads the program itself. */}
        <section className="block speech" aria-labelledby="speech">
          <div className="strip"><p id="speech">Screen reader announcement</p></div>
          <p className="said">“{said}”</p>
        </section>
      </div>
    </div>
  );
}
