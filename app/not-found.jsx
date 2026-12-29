import { Frame } from "../components/frame.jsx";

export const metadata = { title: "Page not found: OSC 508" };

// GitHub Pages serves this for any address that doesn't exist, so it can't mark a place in the menu.
export default function NotFound() {
  return (
    <Frame here="">
      <main id="main" tabIndex={-1} className="home example">
        <h1>Page Not Found</h1>
        <p>There's no page at this address. It may have been mistyped, or the page may have moved.</p>
        <p>Try the menu, or go to the <a href="/">OSC 508 home page</a>.</p>
      </main>
    </Frame>
  );
}
