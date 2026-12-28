import { Header } from "../../components/header.jsx";
import Article, { title, description } from "../../content/downloads.mdx";

export const metadata = { title: `${title}: OSC 508`, description, openGraph: { title, description, type: "article", url: "/downloads/" } };

export default function Page() {
  return (
    <>
      <Header />
      <main id="main" className="wrap home example"><Article /></main>
    </>
  );
}
