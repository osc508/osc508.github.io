# OSC 508: Terminal Accessibility Tree

OSC 508 is a draft escape sequence protocol that lets a terminal program describe its interface using semantics similar to ARIA alongside each frame it draws. OSC 508 support gives assistive technology such as screen readers access to a semantic tree representation of the UI instead of a grid of characters.

For example, a program with OSC 508 support that draws the following TUI:

<pre class="art" role="img" aria-label="A search box containing “cargo”, above two results. The second, “cargo test”, is marked with an arrow.">
┌─ Search commands ───────────┐
│                             │
│  Search: [ cargo█        ]  │
│                             │
│  ┌─ Results (2) ─────────┐  │
│  │                       │  │
│  │    cargo build        │  │
│  │  ❯ cargo test      ◀  │  │
│  │                       │  │
│  └───────────────────────┘  │
│                             │
└─────────────────────────────┘
</pre>

would also send this, encoded as JSON:

```
combobox "Search",
  value "cargo",
  active option "cargo test"
listbox "Results"
  option "cargo build"
  option "cargo test", selected
```

A terminal emulator with OSC 508 support in turn makes that accessibility tree available to assistive technologies and forwards actions, such as clicks, back to the program.

## Demo

<iframe class="video" src="https://www.youtube-nocookie.com/embed/CjojAM1xKI0" title="OSC 508 full demo video" loading="lazy" allow="encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>

This video demos OSC 508 patches for 10 programs and 7 terminal emulators in five different screen readers across Linux, macOS and Windows.

A screen reader-accessible terminal ecosystem would require OSC 508 support in both terminal emulators and terminal programs. Part of the purpose of the demo is to make it easier for sighted developers to understand the value proposition of OSC 508 in order to hopeully help solve this chicken-and-egg problem. Without OSC 508, the user interactions depicted in the video above would be accompanied by a combination of silence and meaningless chaos in the screen reader announcements (this is the status quo OSC 508 aims to improve upon).

Screen readers also differ significantly from one another in their behaviour, and the terminal is unfriendly territory for them at the best of times. Experienced accessibility specialists are likely to be somewhat skeptical of any attempt to solve the longstanding TUI accessibility problem. And so another part of the purpose of the video is to serve as proof of the level of care being taken on quality and compatbility. A dozen bugs were fixed in process of making the first version of this video and 18 more were identified in the resulting transcripts and fixed in the second version. And around a quarter of commits on OSC 508-related projects so far at the time of writing relate to compatibility for a specific screen reader.

## Try it

Ectoplasm is an experimental terminal for trying OSC 508 with your own screen reader. You can install it alongside your usual terminal. It's available for macOS so far. Most programs don't support OSC 508 yet, so there's also a version of fzf, a search tool, that does.

1. Download [Ectoplasm for macOS](https://github.com/osc508/ectoplasm/releases/latest/download/Ectoplasm-macos.zip) and [fzf with OSC 508](https://github.com/osc508/ectoplasm/releases/latest/download/fzf-osc508-macos.zip). Both work on Apple silicon and Intel Macs with macOS 13 or later.
2. Open both zip files in Finder, unless your browser has already done it.
3. Move Ectoplasm to your Applications folder.
4. Open Ectoplasm, and choose Open when macOS asks.
5. With your screen reader on, type `ls | ~/Downloads/fzf/fzf` and press Return. If macOS asks whether Ectoplasm may use your Downloads folder, choose Allow.
6. Type to search the files in your home folder, and use the up and down arrow keys to move through the results. Press Escape to leave.

Ectoplasm doesn't update itself. Its [README](https://github.com/osc508/ectoplasm#readme) lists the known problems and explains how to build it for Linux and Windows.

Ectoplasm is based on [Ghostty](https://ghostty.org), but isn't affiliated with or supported by the Ghostty project. Please [report problems to us](https://github.com/osc508/ectoplasm/issues) and not to them.

## Specification

Latest version: [v{latest}](/spec/{latest}/). The [spec's version history](/spec/history/) is also available.

## Proof of concept

OSC 508 is currently being refined through a series of proofs of concept. This process involves patching in OSC 508 support to well known existing programs and terminal emulators. Identifying [ecosystem obstacles](https://github.com/orgs/osc508/discussions/categories/ecosystem-obstacles) as well as [potential spec improvements](https://github.com/orgs/osc508/discussions/categories/potential-spec-improvements) is the primary purpose of this.

Another purpose is to help clarify the technical details of OSC 508 support for the developer community in general and for key stakeholders such as the maintainers of this software in particular.

- [Lazygit](https://github.com/osc508/lazygit/pull/1)
- [Ghostty](https://github.com/osc508/ghostty/pull/1)
- [fzf](https://github.com/osc508/fzf/pull/1)
- [Atuin](https://github.com/osc508/atuin/pull/1)
- [Kitty](https://github.com/osc508/kitty/pull/1)
- [OpenCode](https://github.com/osc508/opencode/pull/1)
- [Zellij](https://github.com/osc508/zellij/pull/1)
- [Ink](https://github.com/osc508/ink/pull/1)
- [Nanocoder](https://github.com/osc508/nanocoder/pull/1)
- [wiki-cli](https://github.com/osc508/wiki-cli/pull/1)
- [GNOME Terminal](https://github.com/osc508/vte/pull/1)
- [Konsole](https://github.com/osc508/konsole/pull/1)
- [iTerm2](https://github.com/osc508/iTerm2/pull/1)
- [Windows Terminal](https://github.com/osc508/windows-terminal/pull/1)
- [Posting](https://github.com/osc508/posting/pull/1)
- [dialog](https://github.com/osc508/dialog/pull/1)
- [ncurses](https://github.com/osc508/ncurses/pull/1)
- [GhostWin](https://github.com/osc508/ghostwin/pull/1)

## Documentation

Widespread adoption seems unlikely without comprehensive documentation. It's coming.

Before getting around to the easy, obvious things like API docs for the libraries, focus is on the harder, more unknown things. The ongoing work on the proofs of concept is surfacing terminal-specific screen reader accessibility quirks that need documenting.

- [Button Pattern](/patterns/button/)
- [Combobox Pattern](/patterns/combobox/)
- [Dialog Pattern](/patterns/dialog/)

## Discussions

The OSC 508 organization has discussions enabled. Take a look at the [open discussions](https://github.com/orgs/osc508/discussions), and [create a new one](https://github.com/orgs/osc508/discussions/new/choose) if you have something new to bring up.

## Status

This is an early draft and a work in progress.

## Language support

Libraries exist for the following languages.

- [Rust](https://github.com/osc508/rust)
- [Go](https://github.com/osc508/go)
- [TypeScript](https://github.com/osc508/typescript)
- [Python](https://github.com/osc508/python)
- [C](https://github.com/osc508/c)

## Screen reader support

OSC 508 has been tested with JAWS, Narrator and NVDA on Windows, Orca on Linux, and VoiceOver on macOS. Together, these are the main desktop screen readers of the vast majority of respondents to [WebAIM's 2026 screen reader survey](https://webaim.org/projects/screenreadersurvey11/).

## Related

- [The text mode lie: why modern TUIs are a nightmare for accessibility](https://xogium.me/the-text-mode-lie-why-modern-tuis-are-a-nightmare-for-accessibility)\
  A very impassioned rant that appeared on Lobste.rs in mid 2026.
- [Mitchell Hashimoto's comment on the Lobste.rs post](https://lobste.rs/s/ifbdw1/text_mode_lie_why_modern_tuis_are#c_awixrd)\
  "We need the equivalent of ARIA-style annotations but for terminal cells, runs, and regions. No such initiative exists."
- [fzf#2452: accessibility improvements](https://github.com/junegunn/fzf/issues/2452)\
  Blind Orca user demonstrating demand for an accessible TUI.
- [Accessibility of Command Line Interfaces](https://research.google/pubs/accessibility-of-command-line-interfaces/)\
  Google study from 2021 finding that being text-based doesn't make CLIs accessible, because screen readers need structure to navigate.
- [molerat](https://github.com/orhun/molerat)\
  Delivers screen reader accessible TUIs for one language and operating system, but doesn't work for TUIs over SSH as it depends on direct communication between processes on the same machine.
- [AccessKit](https://github.com/AccessKit/accesskit)\
  Accessibility infrastructure for UI toolkits. A lot of OSC 508's property set is based on this.
- [opentui#423: Accessibility](https://github.com/anomalyco/opentui/issues/423)\
  A discussion of how a TUI framework could support screen readers.
- [terminal#14342: [Spec] VT Sequence for Screen Reader Control](https://github.com/microsoft/terminal/pull/14342)\
  A proposed Windows Terminal spec for escape sequences that pause a screen reader's announcements and give it text to speak.

## About this page

It's a known issue that this page has started to look a bit like a really long copypasted AI output. It's really not, though. What's happening here is that the kinds of content and documentation necessary for this project are still being worked out in real time. And while that's happening it doesn't make a lot of sense to lock in any particular design. So for now everything's being linked here in one big landing page document. Later once the overall structure starts to become clearer it'll be tidied up.
