// What the blog's list and its posts are made of.
import { longDate, posts } from "../lib/posts.mjs";

const PostDate = ({ date }) => <p className="posted"><time dateTime={date}>{longDate(date)}</time></p>;

// Goes under a post's title: who wrote it, and when. The name is beside the picture, so the picture has no alt text of its own.
export const Posted = ({ date }) => (
  <div className="byline">
    <img src="/assets/blog/henry.webp" alt="" width="40" height="40" />
    <div>
      <p className="author">Henry Catalini Smith</p>
      <PostDate date={date} />
    </div>
  </div>
);

// A card for one post, by its file's name. It looks like the one for the newest post on the landing page.
export const PostCard = ({ name }) => {
  const post = posts.find(({ href }) => href === `/blog/${name}/`);
  if (!post) throw new Error(`There is no post called ${name}`);
  return (
    <div className="latest">
      <h2><a href={post.href}>{post.title}</a></h2>
      <PostDate date={post.date} />
      <p>{post.description}</p>
    </div>
  );
};

export const Posts = () => (
  <ul className="posts">
    {posts.map(({ title, description, date, href }) => (
      <li key={href}>
        <h2><a href={href}>{title}</a></h2>
        <PostDate date={date} />
        <p>{description}</p>
      </li>
    ))}
  </ul>
);
