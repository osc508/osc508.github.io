// What the blog's list and its posts are made of.
import { longDate, posts } from "../lib/posts.mjs";

export const Posted = ({ date }) => <p className="posted"><time dateTime={date}>{longDate(date)}</time></p>;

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
