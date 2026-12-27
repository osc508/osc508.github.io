"use client";
import { useId, useSyncExternalStore } from "react";

// What was picked last, by the name it's remembered under. Tabs with the same name change together.
const picked = {};
const listeners = new Set();

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function read(name) {
  if (!(name in picked)) {
    try { picked[name] = localStorage.getItem(name); } catch { picked[name] = null; }
  }
  return picked[name];
}

function pick(name, tab) {
  picked[name] = tab;
  try { localStorage.setItem(name, tab); } catch { /* it's only remembered for now */ }
  listeners.forEach((listener) => listener());
}

// As in https://www.w3.org/WAI/ARIA/apg/patterns/tabs/. A tab shows its panel when it gets the focus.
// The tab named in `open`, or else the first one, shows until the reader picks another.
export function Tabs({ label, remember, tabs, open }) {
  const id = useId();
  const remembered = useSyncExternalStore(subscribe, () => read(remember), () => null);
  const find = (wanted) => tabs.findIndex(({ name }) => name === wanted);
  const current = Math.max(find(remembered) === -1 ? find(open) : find(remembered), 0);

  function show(tab, index) {
    // A video would go on talking in a hidden panel.
    if (index !== current) tab.closest(".tabs").querySelectorAll("video").forEach((video) => video.pause());
    pick(remember, tabs[index].name);
    tab.focus();
  }

  function onKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const count = tabs.length;
    const next = { ArrowRight: (current + 1) % count, ArrowLeft: (current + count - 1) % count, Home: 0, End: count - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    show(event.currentTarget.children[next], next);
  }

  return (
    <div className="tabs">
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown}>
        {tabs.map(({ name }, i) => (
          <button key={name} type="button" role="tab" id={`${id}-tab-${i}`} aria-controls={`${id}-panel-${i}`}
            aria-selected={i === current} tabIndex={i === current ? 0 : -1} onClick={(event) => show(event.currentTarget, i)}>
            {name}
          </button>
        ))}
      </div>
      {tabs.map(({ name, panel }, i) => (
        <div key={name} role="tabpanel" id={`${id}-panel-${i}`} aria-labelledby={`${id}-tab-${i}`} tabIndex={0} hidden={i !== current}>{panel}</div>
      ))}
    </div>
  );
}
