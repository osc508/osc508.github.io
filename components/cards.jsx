// The list of patterns: a card for each, with a drawing, a name and a description.
// The drawings are decoration, so screen readers skip them. Their colours come from site.css, for light and dark.
const drawings = {
  // [ Start ], with the focus on it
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
  // An open button with an arrow, over what it shows, and a closed one below
  disclosure: (
    <>
      <rect className="link" x="12" y="14" width="76" height="16" />
      <path className="stroke on-link" d="M19 19L25 25L31 19M40 22H78" />
      <path className="stroke dim" d="M32 42H78M32 56H64" />
      <path className="stroke" d="M22 71L28 77L22 83M40 77H72" />
    </>
  ),
  // Three boxes in brackets, with the middle one checked
  checkbox: (
    <>
      <path className="stroke dim" d="M22 17H17V31H22M34 17H39V31H34M50 24H82" />
      <path className="stroke" d="M22 43H17V57H22M34 43H39V57H34M50 50H76" />
      <path className="stroke pick" d="M24 46L32 54M32 46L24 54" />
      <path className="stroke dim" d="M22 69H17V83H22M34 69H39V83H34M50 76H70" />
    </>
  ),
  // A list with the current row filled in
  listbox: (
    <>
      <path className="stroke dim" d="M20 22H66M20 38H76" />
      <rect className="link" x="12" y="46" width="76" height="16" />
      <path className="stroke on-link" d="M20 54H60" />
      <path className="stroke dim" d="M20 70H72M20 85H54" />
    </>
  ),
  // A status line that's being announced, under a program
  live: (
    <>
      <path className="stroke dim" d="M14 18H70M14 32H82M14 46H56" />
      <path className="stroke faint" d="M14 59H86" />
      <path className="stroke" d="M14 76H46" />
      <path className="stroke pick" d="M58 70Q62 76 58 82M68 66Q75 76 68 86M78 62Q88 76 78 90" />
    </>
  ),
  // Two panels with titles in their borders, and the focus in the first
  group: (
    <>
      <path className="stroke pick" d="M18 22H10V80H46V22H38" />
      <path className="stroke" d="M22 22H34" />
      <path className="stroke dim" d="M18 38H38M18 52H32" />
      <path className="stroke dim" d="M62 22H54V80H90V22H82M66 22H78M62 38H82M62 52H76" />
    </>
  ),
  // A row of three menus, with the first one open and its first item filled in
  menu: (
    <>
      <path className="stroke" d="M14 20H32" />
      <path className="stroke dim" d="M46 20H62M74 20H88" />
      <path className="stroke" d="M10 32H64V86H10Z" />
      <rect className="link" x="16" y="38" width="42" height="14" />
      <path className="stroke on-link" d="M22 45H46" />
      <path className="stroke dim" d="M22 61H50M22 75H42" />
    </>
  ),
  // A bar that's a bit over half full, over a line of text
  progress: (
    <>
      <path className="stroke dim" d="M14 28H52M72 28H86" />
      <rect className="link" x="14" y="42" width="42" height="16" />
      <path className="stroke" d="M56 42H86V58H56" />
      <path className="stroke dim" d="M14 73H64" />
    </>
  ),
  // Three circles, with the middle one filled in
  radio: (
    <>
      <circle className="stroke dim" cx="24" cy="24" r="9" />
      <path className="stroke dim" d="M44 24H76" />
      <circle className="stroke" cx="24" cy="50" r="9" />
      <circle className="link" cx="24" cy="50" r="4" />
      <path className="stroke" d="M44 50H82" />
      <circle className="stroke dim" cx="24" cy="76" r="9" />
      <path className="stroke dim" d="M44 76H68" />
    </>
  ),
  // A row of headers over three columns, with the current row filled in
  table: (
    <>
      <path className="stroke" d="M18 20H38M50 20H62M74 20H84" />
      <path className="stroke faint" d="M12 32H88" />
      <path className="stroke dim" d="M18 43H34M50 43H60M74 43H82" />
      <rect className="link" x="12" y="51" width="76" height="16" />
      <path className="stroke on-link" d="M18 59H38M50 59H62M74 59H82" />
      <path className="stroke dim" d="M18 76H30M50 76H58M74 76H84" />
    </>
  ),
  // Three tabs, with the first one selected, over its panel
  tabs: (
    <>
      <rect className="link" x="10" y="18" width="26" height="18" />
      <path className="stroke on-link" d="M16 27H30" />
      <path className="stroke dim" d="M44 27H58M70 27H84" />
      <path className="stroke" d="M10 38H90V84H10Z" />
      <path className="stroke dim" d="M20 53H66M20 68H54" />
    </>
  ),
  // An open folder with the current item inside it, and a closed folder below
  tree: (
    <>
      <path className="stroke" d="M12 16L18 22L24 16M32 19H66" />
      <rect className="link" x="26" y="29" width="62" height="16" />
      <path className="stroke on-link" d="M36 37H76" />
      <path className="stroke dim" d="M36 53H72M36 67H80M15 77L21 83L15 89M32 83H62" />
    </>
  ),
  // Three sliders under each other, with the focus on the middle one
  slider: (
    <>
      <path className="stroke dim" d="M12 22H88" />
      <rect className="dimmed" x="62" y="14" width="10" height="16" />
      <path className="stroke" d="M12 50H88" />
      <rect className="link" x="40" y="40" width="12" height="20" />
      <path className="stroke dim" d="M12 78H88" />
      <rect className="dimmed" x="52" y="70" width="10" height="16" />
    </>
  ),
  // A number in a box, with an arrow up above it and an arrow down below
  spin: (
    <>
      <path className="stroke" d="M40 24L50 14L60 24" />
      <rect className="link" x="26" y="34" width="48" height="32" />
      <path className="stroke on-link" d="M36 44L42 41V59M55 41H64V50H55V59H64" />
      <path className="stroke" d="M40 76L50 86L60 76" />
    </>
  ),
  // Lines of text with an underlined link in the middle of one
  link: (
    <>
      <path className="stroke dim" d="M12 24H88" />
      <path className="stroke dim" d="M12 48H28M76 48H88" />
      <rect className="link" x="34" y="40" width="36" height="16" />
      <path className="stroke" d="M34 63H70" />
      <path className="stroke dim" d="M12 80H64" />
    </>
  ),
  // A page with a heading, a paragraph, and a block of code with a bar beside it
  document: (
    <>
      <path className="stroke" d="M18 10H82V90H18Z" />
      <rect className="link" x="28" y="19" width="30" height="10" />
      <path className="stroke dim" d="M28 41H72M28 53H62" />
      <path className="stroke pick" d="M29 65V81" />
      <path className="stroke dim" d="M38 68H64M38 79H56" />
      </>
    ),
  // A list with bullets, and a shorter list inside its second item
  list: (
    <>
      <circle className="link" cx="16" cy="20" r="4" />
      <path className="stroke" d="M28 20H84" />
      <circle className="link" cx="16" cy="40" r="4" />
      <path className="stroke" d="M28 40H66" />
      <circle className="stroke dim" cx="34" cy="60" r="3" />
      <path className="stroke dim" d="M46 60H86" />
      <circle className="stroke dim" cx="34" cy="80" r="3" />
      <path className="stroke dim" d="M46 80H74" />
    </>
  ),
  // Three settings with a switch after each, and the middle one turned on
  switch: (
    <>
      <path className="stroke dim" d="M12 22H42M58 14H88V30H58Z" />
      <rect className="dimmed" x="60" y="16" width="12" height="12" />
      <path className="stroke" d="M12 50H46M58 42H88V58H58Z" />
      <rect className="link" x="74" y="44" width="12" height="12" />
      <path className="stroke dim" d="M12 78H38M58 70H88V86H58Z" />
      <rect className="dimmed" x="60" y="72" width="12" height="12" />
    </>
  ),
  // A row of three buttons, with the focus on the first one, over the text that they're for
  toolbar: (
    <>
      <path className="stroke dim" d="M8 16H92V44H8Z" />
      <rect className="link" x="15" y="23" width="20" height="14" />
      <rect className="dimmed" x="41" y="23" width="18" height="14" />
      <rect className="dimmed" x="65" y="23" width="18" height="14" />
      <path className="stroke dim" d="M12 58H78M12 72H88M12 86H56" />
    </>
  ),
  // A button with the focus on it, and a box with some text that points up at it
  tooltip: (
    <>
      <rect className="link" x="14" y="16" width="36" height="20" />
      <path className="stroke on-link" d="M22 26H42" />
      <rect className="dimmed" x="60" y="16" width="26" height="20" />
      <path className="stroke" d="M12 52H26L32 44L38 52H88V84H12Z" />
      <path className="stroke dim" d="M21 63H78M21 74H60" />
    </>
  ),
  // Two lines of text in a box, with a cursor at the end of the second
  field: (
    <>
      <path className="stroke dim" d="M12 21H40" />
      <path className="stroke" d="M12 34H88V80H12Z" />
      <path className="stroke" d="M22 48H74M22 66H46" />
      <rect className="link" x="53" y="58" width="8" height="16" />
    </>
  ),
  // Three bars of different lengths next to their names, with the focus on the longest
  chart: (
    <>
      <path className="stroke" d="M26 12V88" />
      <path className="stroke dim" d="M10 24H18M10 76H18" />
      <path className="stroke" d="M10 50H18" />
      <rect className="dimmed" x="32" y="16" width="30" height="16" />
      <rect className="link" x="32" y="42" width="56" height="16" />
      <rect className="dimmed" x="32" y="68" width="18" height="16" />
    </>
  ),
  // Three boxes that are filled in up to different points, with the focus on the fullest
  meter: (
    <>
      <path className="stroke dim" d="M12 14H88V30H12Z" />
      <rect className="dimmed" x="16" y="18" width="24" height="8" />
      <path className="stroke" d="M12 42H88V58H12Z" />
      <rect className="link" x="16" y="46" width="60" height="8" />
      <path className="stroke dim" d="M12 70H88V86H12Z" />
      <rect className="dimmed" x="16" y="74" width="38" height="8" />
    </>
  ),
  // A magnifying glass in a field, over two results
  search: (
    <>
      <path className="stroke" d="M12 14H88V46H12Z" />
      <circle className="stroke pick" cx="26" cy="28" r="6" />
      <path className="stroke pick" d="M30 32L36 38" />
      <rect className="link" x="46" y="22" width="8" height="16" />
      <path className="stroke dim" d="M18 62H76M18 80H60" />
    </>
  ),
  // Lines of text with a scrollbar on the right, whose handle is near the top
  scrollbar: (
    <>
      <path className="stroke dim" d="M12 18H64M12 34H56M12 50H66M12 66H48M12 82H60" />
      <path className="stroke" d="M82 12V88" />
      <rect className="link" x="76" y="20" width="12" height="30" />
    </>
  ),
  // A clock with its hand at ten past
  timer: (
    <>
      <circle className="stroke" cx="50" cy="54" r="32" />
      <path className="stroke" d="M50 22V12M42 12H58" />
      <path className="stroke pick" d="M50 32V54L64 46" />
    </>
  ),
  // Two parts with a line between them, which has the focus and an arrow on each side
  splitter: (
    <>
      <path className="stroke dim" d="M10 20H28M10 34H24M10 66H28M10 80H22" />
      <rect className="link" x="42" y="12" width="6" height="76" />
      <path className="stroke pick" d="M32 44L26 50L32 56M58 44L64 50L58 56" />
      <path className="stroke dim" d="M62 20H90M62 34H82M62 66H88M62 80H78" />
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
