// The list of patterns: a card for each, with a drawing, a name and a description.
// The drawings are decoration, so screen readers skip them. Their colours come from site.css, for light and dark.
const drawings = {
  // [ Play ], with the focus on it
  button: (
    <>
      <path className="stroke" d="M29 38H22V62H29M71 38H78V62H71" />
      <rect className="link" x="33" y="38" width="34" height="24" />
      <path className="stroke on-link" d="M41 50H59" />
    </>
  ),
  // A field with a cursor, over results with the first one picked
  combobox: (
    <>
      <path className="stroke" d="M18 25H40" />
      <rect className="link" x="46" y="17" width="8" height="16" />
      <path className="stroke faint" d="M18 41H82" />
      <path className="stroke pick" d="M18 50L24 55L18 60" />
      <path className="stroke" d="M34 55H70" />
      <path className="stroke dim" d="M34 69H78M34 83H62" />
    </>
  ),
  // A box with a title and two buttons, over a program
  dialog: (
    <>
      <path className="stroke dim" d="M12 16H58M12 29H76M12 42H20M12 55H20M12 68H20" />
      <rect className="ground" x="27" y="36" width="61" height="50" />
      <path className="stroke" d="M34 38H27V86H88V38H66M41 38H59" />
      <path className="stroke dim" d="M37 53H74" />
      <rect className="link" x="37" y="67" width="17" height="9" />
      <rect className="dimmed" x="61" y="67" width="17" height="9" />
    </>
  ),
};

export const Cards = ({ children }) => <ul className="cards">{children}</ul>;

export function Card({ href, name, drawing, children }) {
  return (
    <li>
      <svg viewBox="0 0 100 100" width="100" height="100" aria-hidden="true">{drawings[drawing]}</svg>
      <h2><a href={href}>{name}</a></h2>
      <div>{children}</div>
    </li>
  );
}
