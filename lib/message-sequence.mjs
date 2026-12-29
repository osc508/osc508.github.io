// The messages of a whole session, for the page that draws them. They're recorded while the site is built, from the
// program and the terminal of the interactive demo, so they're what the library really sends.
import { Program } from "./demo-program.mjs";
import { Terminal } from "./demo-terminal.mjs";

// Control sequences as people write them down: ESC [ ? 2508 h. A payload is cut short.
const spell = (sequence) => sequence.startsWith("\x1b]")
  ? sequence.replace(/^\x1b\]508;([^;]*);(.{0,12}).*\x1b\\$/s, "ESC ] 508 ; $1 ; $2… ESC \\")
  : sequence.replace("\x1b", "ESC").match(/ESC|\d+|./g).join(" ");
const split = (data) => data.match(/\x1b\][^\x1b]*\x1b\\|\x1b\[[\x20-\x3f]*[\x40-\x7e]/g);

export function record() {
  const terminal = new Terminal();
  let written = "";
  const program = new Program((data) => {
    written += data;
    terminal.write(data);
  });
  // The next messages in a direction, each with what it's for. A mismatch means that the program or its library has changed.
  const messages = (from, to, data, texts) => {
    const sequences = split(data);
    if (sequences.length !== texts.length) throw new Error(`Expected ${texts.length} messages from the ${from}: ${JSON.stringify(data)}`);
    return sequences.map((sequence, i) => ({
      from, to, text: texts[i], code: spell(sequence), ordinary: !/508|2509/.test(sequence),
      ...(sequence.includes("t=update") && { json: terminal.update.json, size: sequence.length }),
    }));
  };
  const sent = (...texts) => {
    const data = written;
    written = "";
    return messages("program", "terminal", data, texts);
  };
  const replied = (...texts) => {
    const replies = terminal.replies.splice(0, texts.length);
    const list = messages("terminal", "program", replies.join(""), texts);
    for (const reply of replies) program.input(reply);
    return list;
  };
  const ordinary = (from, to, text, code) => ({ from, to, text, code, ordinary: true });
  const heard = (text) => ordinary("terminal", "user", text);
  const id = (label) => [...terminal.nodes.values()].find((node) => node.label === label).id;
  const screen = (label) => ({ label, rows: program.draw() });

  const stages = [];
  stages.push({
    name: "The program starts",
    text: "It asks the terminal whether it supports OSC 508. Right after that it asks a second question, which every terminal answers.",
    messages: [
      ...sent("Do you support OSC 508?", "What kind of terminal are you?"),
      ...replied("Yes, and it’s off (2)", "I’m compatible with a VT220 (62)"),
    ],
    after: "If only the second answer comes, the terminal doesn’t support OSC 508. The program then never sends anything else for it.",
  });
  stages.push({
    name: "It turns OSC 508 on",
    text: "The program also draws its screen, as it would in any terminal.",
    messages: [
      ...sent("Turn OSC 508 on", "Send me actions too, such as clicks"),
      ...replied("What I can take: version 1, sequences of 4 KiB, messages of 1,024 KiB, 10,000 elements, actions and bounds (5), and the key for this session"),
      ordinary("program", "terminal", "Text and colours for the screen"),
    ],
    screen: screen("README.md is the current file."),
    after: "The key is three numbers that a real terminal chooses at random for each session. The program repeats them as k in every message, and the terminal ignores messages without them. That way, a file or a log that’s only printed can’t pass for a program’s interface. No tree has been sent yet, because nothing has asked for one.",
  });
  stages.push({
    name: "The first tree",
    text: "The terminal asks for a tree when something wants to read it. If a screen reader is already on, that’s straight away.",
    messages: [
      ordinary("user", "terminal", "Turns on a screen reader"),
      ...replied("Send me the whole tree"),
      ...sent("The whole tree"),
      heard("The screen reader gets the tree, with the focus on README.md"),
    ],
    after: "The program isn’t told what wants the tree. It could also be an AI agent or a test.",
  });
  program.key("ArrowDown");
  stages.push({
    name: "The user presses a key",
    text: "Keys work as they always have. The program draws the change, and sends the elements that are different in the same write.",
    messages: [
      ordinary("user", "terminal", "Presses ↓"),
      ordinary("terminal", "program", "The ↓ key", spell("\x1b[B")),
      ordinary("program", "terminal", "Text and colours for the rows that changed"),
      ...sent("The two files that changed, and the new focus"),
      heard("The screen reader gets the new focus, package.json"),
    ],
    screen: screen("package.json is the current file."),
  });
  const file = "src/app.ts";
  terminal.act(id(file), "click");
  stages.push({
    name: "The user clicks with the screen reader",
    text: "The terminal tells the program which element was clicked. This program stages a file when it’s clicked.",
    messages: [
      ordinary("user", "terminal", `Clicks ${file} with the screen reader`),
      ...replied(`An action (4) on element ${id(file)}, which is ${file}: click (1)`),
      ordinary("program", "terminal", "Text and colours for the rows that changed"),
      ...sent("The two files that changed, and the new focus"),
      heard(`The screen reader gets the new focus, ${file}, which is now checked`),
    ],
    screen: screen(`${file} is the current file, and it’s staged.`),
    after: "There’s no separate reply to a click. The update is the answer. A click with the mouse isn’t part of OSC 508, and gets to the program the way it always has.",
  });
  terminal.replies.push("\x1b[?508;3y");
  stages.push({
    name: "Nothing is reading any more",
    text: "The terminal can say so, and then the program can stop sending trees.",
    messages: [
      ordinary("user", "terminal", "Turns off the screen reader"),
      ...replied("Nothing needs the tree now"),
    ],
    after: "OSC 508 stays on. If something wants the tree later, the terminal asks for the whole tree again.",
  });
  program.client.close();
  stages.push({
    name: "The program exits",
    text: "It turns OSC 508 off, and repeats the question that every terminal answers.",
    messages: [
      ...sent("Turn OSC 508 off", "What kind of terminal are you?"),
      ...replied("I’m compatible with a VT220 (62)"),
    ],
    after: "The program reads everything up to that answer before it exits. Otherwise, messages that were still on their way would end up as text in the shell.",
  });
  return stages;
}
