import { readFileSync } from "node:fs";
import { Header } from "../components/header.jsx";
import { latest } from "../lib/versions.mjs";

const title = "OSC 508: Terminal Accessibility Tree";
const description = "A draft escape sequence protocol that lets terminal programs describe their interface to screen readers and AI agents.";
export const metadata = { title, description, openGraph: { title, description, type: "website", url: "/" } };

export default function Page() {
  const html = readFileSync("content/landing.html", "utf8").replaceAll("{latest}", latest);
  return (
    <>
      <Header page="/" />
      <main id="main" className="wrap home" dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}
