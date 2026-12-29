// The blog's RSS feed.
import { posts } from "../../../lib/posts.mjs";

const site = "https://osc508.github.io";
const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export const dynamic = "force-static";

export function GET() {
  const items = posts.map(({ title, description, date, href }) => `
    <item>
      <title>${escape(title)}</title>
      <link>${site}${href}</link>
      <guid>${site}${href}</guid>
      <pubDate>${new Date(date).toUTCString()}</pubDate>
      <description>${escape(description)}</description>
    </item>`).join("");
  return new Response(`<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>OSC 508 blog</title>
    <link>${site}/blog/</link>
    <description>News and notes from the OSC 508 project.</description>
    <language>en</language>
    <atom:link href="${site}/blog/feed.xml" rel="self" type="application/rss+xml" />${items}
  </channel>
</rss>
`, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
