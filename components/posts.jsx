// What the blog's list and its posts are made of.
import { longDate, posts } from "../lib/posts.mjs";

export const Posted = ({ date }) => <p className="posted"><time dateTime={date}>{longDate(date)}</time></p>;

// A card for one post, by its file's name. It looks like the one for the newest post on the landing page.
export const PostCard = ({ name }) => {
  const post = posts.find(({ href }) => href === `/blog/${name}/`);
  if (!post) throw new Error(`There is no post called ${name}`);
  return (
    <div className="latest">
      <h2><a href={post.href}>{post.title}</a></h2>
      <Posted date={post.date} />
      <p>{post.description}</p>
    </div>
  );
};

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
