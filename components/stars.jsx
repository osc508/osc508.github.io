"use client";
import { useEffect, useState } from "react";

// The spec repository's star count. There's no count if GitHub doesn't answer.
export function Stars() {
  const [count, setCount] = useState();
  useEffect(() => {
    fetch("https://api.github.com/repos/osc508/spec").then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(({ stargazers_count: n }) => { if (Number.isInteger(n)) setCount(n); }).catch(() => {});
  }, []);
  return (
    <a id="stars" className="star" href="https://github.com/osc508/spec">
      <span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 .9l2.2 4.5 4.9.7-3.6 3.5.9 4.9L8 12.2l-4.4 2.3.9-4.9L.9 6.1l4.9-.7z" /></svg>Stars<span className="vh"> for the spec on GitHub</span></span>
      {count !== undefined && <span className="count"><span className="vh">: </span>{count.toLocaleString("en")}</span>}
    </a>
  );
}
