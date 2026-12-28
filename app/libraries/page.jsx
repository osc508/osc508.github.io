import { Header } from "../../components/header.jsx";
import Article, { title, description } from "../../content/libraries.mdx";

export const metadata = { title: `${title}: OSC 508`, description, openGraph: { title, description, type: "website", url: "/libraries/" } };

export default function Page() {
  return (
    <>
      <Header page="/libraries/" />
      <main id="main" className="wrap home example"><Article /></main>
    </>
  );
}
