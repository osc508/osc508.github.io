// The address that search engines should list a page at, and the blog's feed.
// A page's own alternates replace the layout's completely, so both are here.
export const alternates = (canonical) => ({ canonical, types: { "application/rss+xml": [{ url: "/blog/feed.xml", title: "OSC 508 blog" }] } });
