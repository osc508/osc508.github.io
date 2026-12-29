// The blog's posts, newest first, from the files in content/blog.
import { readFileSync, readdirSync } from "node:fs";

const field = (source, name, file) => {
  const value = new RegExp(`^export const ${name} = "(.+)";$`, "m").exec(source)?.[1];
  if (!value) throw new Error(`${file} has no ${name}`);
  return value;
};

export const posts = readdirSync("content/blog").filter((file) => file.endsWith(".mdx")).map((file) => {
  const source = readFileSync(`content/blog/${file}`, "utf8");
  const [title, description, date] = ["title", "description", "date"].map((name) => field(source, name, file));
  return { title, description, date, href: `/blog/${file.slice(0, -".mdx".length)}/` };
}).sort((a, b) => b.date.localeCompare(a.date));

const format = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });
export const longDate = (date) => format.format(new Date(date));
