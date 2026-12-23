// Every version of the spec, newest first. Each is a file in content/spec, copied from its tag.
import { readdirSync, readFileSync } from "node:fs";

const parts = (version) => version.split(".").map(Number);
const newestFirst = (a, b) => {
  const [x, y] = [parts(a), parts(b)];
  return y[0] - x[0] || y[1] - x[1] || (y[2] ?? 0) - (x[2] ?? 0);
};

export const versions = readdirSync("content/spec").map((file) => file.replace(/\.md$/, "")).sort(newestFirst);
export const latest = versions[0];
export const read = (version) => readFileSync(`content/spec/${version}.md`, "utf8");

// From the line under the document's title.
export const dateOf = (version) => /^\*\*Revision .*?(\d{4}-\d\d-\d\d)/m.exec(read(version))[1];
