// What the blog's list and its posts are made of.
import { posts } from "../lib/posts.mjs";

const format = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });

export const Posted = ({ date }) => <p className="posted"><time dateTime={date}>{format.format(new Date(date))}</time></p>;

export const Posts = () => (
  <ul className="posts">
    {posts.map(({ title, description, date, href }) => (
      <li key={href}>
        <h2><a href={href}>{title}</a></h2>
        <Posted date={date} />
        <p>{description}</p>
      </li>
    ))}
  </ul>
);
