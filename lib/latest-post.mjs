// The card for the blog's newest post, for the landing page. It's HTML, because that page is Markdown and not MDX.
import { longDate, posts } from "./posts.mjs";

const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
const [{ title, description, date, href }] = posts;

export const latestPost = `<div class="latest">
<h3><a href="${href}">${escape(title)}</a></h3>
<p class="posted"><time datetime="${date}">${longDate(date)}</time></p>
<p>${escape(description)}</p>
</div>`;
