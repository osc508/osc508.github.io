"use client";
import { useId, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

// Every picker on a page shows the same language, and the browser remembers it.
const key = "language";
const listeners = new Set();
let chosen;

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function read() {
  if (chosen === undefined) {
    try { chosen = localStorage.getItem(key); } catch { chosen = null; }
  }
  return chosen;
}

function choose(language) {
  chosen = language;
  try { localStorage.setItem(key, language); } catch { /* it's only remembered for now */ }
  listeners.forEach((listener) => listener());
}

// A tablist, as in https://www.w3.org/WAI/ARIA/apg/patterns/tabs/. A tab shows its panel when it gets the focus.
export function Languages({ label, programs }) {
  const id = useId();
  const remembered = useSyncExternalStore(subscribe, read, () => null);
  const current = Math.max(programs.findIndex(({ language }) => language === remembered), 0);

  // Another picker further up can change height, so this keeps the tab where it was on screen.
  function show(tab, index) {
    const top = tab.getBoundingClientRect().top;
    flushSync(() => choose(programs[index].language));
    tab.focus({ preventScroll: true });
    scrollBy(0, tab.getBoundingClientRect().top - top);
  }

  function onKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const count = programs.length;
    const next = { ArrowRight: (current + 1) % count, ArrowLeft: (current + count - 1) % count, Home: 0, End: count - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    show(event.currentTarget.children[next], next);
  }

  return (
    <div className="languages">
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown}>
        {programs.map(({ language }, i) => (
          <button key={language} type="button" role="tab" id={`${id}-tab-${i}`} aria-controls={`${id}-panel-${i}`}
            aria-selected={i === current} tabIndex={i === current ? 0 : -1} onClick={(event) => show(event.currentTarget, i)}>
            {language}
          </button>
        ))}
      </div>
      {programs.map(({ language, html }, i) => (
        <div key={language} role="tabpanel" id={`${id}-panel-${i}`} aria-labelledby={`${id}-tab-${i}`} tabIndex={0} hidden={i !== current}>
          <pre><code dangerouslySetInnerHTML={{ __html: html }} /></pre>
        </div>
      ))}
    </div>
  );
}
