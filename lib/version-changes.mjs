// What changed in each version of the spec, in a line, for the version history.
// Appendix C of the spec has every change. The build stops if a version has no line here.
export const changes = {
  "0.3.29": "Programs can describe text that's scrolled out of view, so that screen readers can read on past the edge of the screen. The user has to be able to reach all of it with the program's own keys too.",
  "0.3.28": "Elements can say that they run another way than usual, such as a vertical slider. When a key moves the caret through a text, terminals should present the line, word or character it moved to.",
  "0.3.27": "Breaking: removes the field for hidden elements. Elements can say that they open a menu or dialog, and programs should have keys for their actions.",
  "0.3.26": "Corrections only. The spec names all six libraries, and says what screen readers read from status messages.",
  "0.3.25": "Breaking: programs repeat a key from the terminal in everything they send, so a printed file or log can't create or change a tree.",
  "0.3.24": "Limits how many other elements can label, describe or be controlled by an element, to 16 of each.",
  "0.3.23": "Programs should keep the terminal's cursor on the current item, which helps in terminals without OSC 508.",
  "0.3.22": "Breaking: three fields have new names, to match the libraries. Nodes are now called elements.",
  "0.3.21": "Programs must not reuse the id of the focused or current item for a different item.",
  "0.3.20": "When a program starts, terminals hold its text back for a limited time until its first tree arrives.",
  "0.3.19": "In a filter list, the focus moves to an item when the user goes to it, and back to the text field on the next edit.",
  "0.3.18": "A new title that includes the version. The protocol hasn't changed.",
  "0.3.17": "Says how terminals treat hidden elements, and when they present the names of dialogs and names that change.",
  "0.3.16": "Defines how a text field names its current item, and recommends one pattern for filter lists.",
  "0.3.15": "Adds rules for invalid values, and shared test examples.",
  "0.3.14": "The Rust, Go and TypeScript libraries are released. Ink can receive text actions with its OSC 508 patch.",
  "0.3.13": "The protocol's numbers are no longer provisional, after a check of 16 terminals and multiplexers found no collisions.",
  "0.3.12": "Corrects what the spec says about how Ink handles messages it doesn't recognise.",
  "0.3.11": "Moves the open questions to GitHub Discussions.",
  "0.3.10": "Rewrites the abstract. The protocol hasn't changed.",
  "0.3.9": "Rewrites the motivation. The protocol hasn't changed.",
  "0.3.8": "Removes the socket, so all messages go through the terminal's own input and output. Terminals say why they ask for a tree.",
  "0.3.7": "Programs should send the position of the focused element and of everything interactive, so that screen readers can highlight what they read.",
  "0.3.6": "Settles three of the open questions.",
  "0.3.5": "Programs that can't hear the terminal can still send full updates.",
  "0.3.4": "Inline programs can say which row their cursor is on, and programs clear the terminal's replies before they exit.",
  "0.3.3": "Numbers the parts of a long message, so that an interrupted one can't look complete. Each terminal has its own socket.",
  "0.3.2": "Programs list every multiplexer they run inside when they connect to the socket.",
  "0.3.1": "Marks every part of a full update, so that a terminal knows from the first part that its request is being answered.",
  "0.3": "Defines how a terminal and a program get back in step after a rejected update, which could make them loop forever.",
  "0.2": "Terminals answer with CSI sequences instead of OSC, and programs that run inline are supported.",
  "0.1": "The first draft.",
};

export function changesIn(version) {
  if (!changes[version]) throw new Error(`Add a line about version ${version} of the spec to lib/version-changes.mjs`);
  return changes[version];
}
