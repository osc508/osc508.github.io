import { Header } from "../../components/header.jsx";
import Article, { title, description } from "../../content/patterns.mdx";

export const metadata = { title: `${title}: OSC 508`, description, openGraph: { title, description, type: "website", url: "/patterns/" } };

export default function Page() {
  return (
    <>
      <Header page="/patterns/" />
      <main id="main" className="wrap home example"><Article /></main>
    </>
  );
}
