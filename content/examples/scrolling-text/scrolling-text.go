package main

import (
	"fmt"
	"os"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

// The start of The Raven, by Edgar Allan Poe
var poem = []string{
	"Once upon a midnight dreary, while I pondered, weak and weary,",
	"Over many a quaint and curious volume of forgotten lore—",
	"While I nodded, nearly napping, suddenly there came a tapping,",
	"As of some one gently rapping, rapping at my chamber door.",
	"“’Tis some visitor,” I muttered, “tapping at my chamber door—",
	"Only this and nothing more.”",
	"Ah, distinctly I remember it was in the bleak December;",
	"And each separate dying ember wrought its ghost upon the floor.",
	"Eagerly I wished the morrow;—vainly I had sought to borrow",
	"From my books surcease of sorrow—sorrow for the lost Lenore—",
	"For the rare and radiant maiden whom the angels name Lenore—",
	"Nameless here for evermore.",
	"And the silken, sad, uncertain rustling of each purple curtain",
	"Thrilled me—filled me with fantastic terrors never felt before;",
	"So that now, to still the beating of my heart, I stood repeating",
	"“’Tis some visitor entreating entrance at my chamber door—",
	"Some late visitor entreating entrance at my chamber door;—",
	"This it is and nothing more.”",
	"Presently my soul grew stronger; hesitating then no longer,",
	"“Sir,” said I, “or Madam, truly your forgiveness I implore;",
	"But the fact is I was napping, and so gently you came rapping,",
	"And so faintly you came tapping, tapping at my chamber door,",
	"That I scarce was sure I heard you”—here I opened wide the door;—",
	"Darkness there and nothing more.",
}

const (
	rows  = 8 // how many lines fit on the screen
	width = 66
)

var (
	client  *osc508.Client
	last    = len(poem) - rows // the furthest that it scrolls
	top     int                // the first line on the screen
	current int                // the line that the user is on
)

// Describes the whole poem to screen readers, with the lines that are out of view.
func describe() osc508.Tree {
	root := &osc508.Element{
		Key: "root", Role: osc508.RoleRegion, Label: "The Raven",
		Description: fmt.Sprintf("Lines %d to %d of %d", top+1, top+rows, len(poem)),
		Actions:     []osc508.ActionName{osc508.ActionScrollUp, osc508.ActionScrollDown},
		Bounds:      &osc508.Bounds{Col: 0, Row: 0, Cols: width, Rows: rows},
	}
	for i, line := range poem {
		element := &osc508.Element{
			Key: fmt.Sprintf("line %d", i+1), Role: osc508.RoleText, Label: line,
			Actions: []osc508.ActionName{osc508.ActionScrollIntoView},
		}
		// Only a line that's on the screen has a place there.
		if i >= top && i < top+rows {
			element.Bounds = &osc508.Bounds{Col: 0, Row: i - top, Cols: width, Rows: 1}
		}
		root.Children = append(root.Children, element)
	}
	return osc508.Tree{Root: root, Focus: fmt.Sprintf("line %d", current+1)}
}

func draw() {
	fmt.Print("\x1b[H\x1b[J")
	for i := top; i < top+rows; i++ {
		style := ""
		if i == current {
			style = "\x1b[7m"
		}
		fmt.Printf("%s%s\x1b[0m\r\n", style, poem[i])
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

// Scrolls as little as it takes to show a line.
func show(line int) {
	top = max(line-rows+1, min(top, line))
}

// Moves the focus this many lines, and scrolls if the new one isn't on the screen.
func move(lines int) {
	current = max(0, min(current+lines, len(poem)-1))
	show(current)
}

// Scrolls this many lines, and keeps the focus on the screen.
func scroll(lines int) {
	top = max(0, min(top+lines, last))
	current = max(top, min(current, top+rows-1))
}

func onKey(key string) {
	switch key {
	case "\x1b[A": // Up
		move(-1)
	case "\x1b[B": // Down
		move(1)
	case "\x1b[5~": // Page Up
		move(-rows)
	case "\x1b[6~": // Page Down
		move(rows)
	case "\x1b[H": // Home
		move(-len(poem))
	case "\x1b[F": // End
		move(len(poem))
	}
}

func onAction(action osc508.Action) {
	switch action.Name {
	case osc508.ActionScrollIntoView:
		// A screen reader has got to this line. The focus stays where it is.
		var number int
		fmt.Sscanf(action.Key, "line %d", &number)
		show(number - 1)
	case osc508.ActionScrollUp:
		scroll(-rows)
	case osc508.ActionScrollDown:
		scroll(rows)
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "raven",
		OnDemand: func() { events <- func() {} }, // draws again
		OnAction: func(action osc508.Action) { events <- func() { onAction(action) } },
	})

	terminal, err := term.MakeRaw(int(os.Stdin.Fd()))
	if err != nil {
		panic(err)
	}
	defer term.Restore(int(os.Stdin.Fd()), terminal)
	fmt.Print("\x1b[?1049h\x1b[?25l") // the alternate screen, without a cursor
	defer fmt.Print("\x1b[?25h\x1b[?1049l")
	client.Start()
	defer client.Close()

	go func() {
		buffer := make([]byte, 4096)
		for {
			n, err := os.Stdin.Read(buffer)
			if err != nil {
				return
			}
			if client.Feed(buffer[:n]) {
				continue // a message from the terminal
			}
			key := string(buffer[:n])
			if key == "\x03" { // Ctrl+C
				events <- func() { running = false }
			} else {
				events <- func() { onKey(key) }
			}
		}
	}()

	for running {
		draw()
		(<-events)()
	}
}
