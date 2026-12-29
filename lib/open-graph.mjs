// What a page looks like when someone shares a link to it. They all have the same picture.
// A page's own openGraph replaces the layout's completely, so each one is made here.
const images = [{ url: "/assets/share.png", width: 1200, height: 630, alt: "OSC 508: Terminal Accessibility Tree. A list of changed files in a terminal program, beside the accessibility tree that describes it." }];
export const openGraph = (page) => ({ siteName: "OSC 508", images, ...page });
