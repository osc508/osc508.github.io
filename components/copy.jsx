"use client";
import { useState } from "react";

// Copies the code block it's in.
export function Copy() {
  const [done, setDone] = useState(false);
  async function copy(event) {
    await navigator.clipboard.writeText(event.currentTarget.closest(".block").querySelector("pre").textContent);
    setDone(true);
    setTimeout(() => setDone(false), 2000);
  }
  return <><button type="button" className="copy" onClick={copy}>{done ? "Copied" : "Copy"}<span className="vh"> code</span></button><span className="vh" role="status">{done && "Copied"}</span></>;
}
