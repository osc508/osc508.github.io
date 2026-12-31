package main

import (
	"fmt"
	"os"
	"strings"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

// A part of the document, and the row that it starts on.
type block struct {
	row  int
	role osc508.Role
	text string
}

var blocks = []block{
	{0, osc508.RoleHeading, "Notes"},
	{2, osc508.RoleParagraph, "Notes keeps your ideas in one place, and\nsyncs them between your devices."},
	{5, osc508.RoleHeading, "Install"},
	{7, osc508.RoleCode, "make install\nnotes login"},
	{10, osc508.RoleNote, "Your old notes aren't changed."},
	{12, osc508.RoleHeading, "Syncing"},
	{14, osc508.RoleParagraph, "Notes sync every hour, and you can work\noffline in between."},
	{17, osc508.RoleImage, "A laptop and a phone, both connected to a server"},
}

const (
	drawing = "[Laptop] <--> [Server] <--> [Phone]"
	height  = 12 // how many rows fit on the screen
)

var styles = map[osc508.Role]string{
	osc508.RoleHeading: "\x1b[1m",
	osc508.RoleCode:    "\x1b[36m",
	osc508.RoleNote:    "Note: ",
}

var (
	client  *osc508.Client
	current int
	top     int // the first block on the screen
)

func (b block) rows() int { return strings.Count(b.text, "\n") + 1 }

// The row after a block.
func (b block) end() int { return b.row + b.rows() }

// The last block that fits on the screen.
func last() int {
	i := len(blocks) - 1
	for blocks[i].end()-blocks[top].row > height {
		i--
	}
	return i
}

func key(i int) string { return fmt.Sprint("row ", blocks[i].row) }

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	first := blocks[top].row
	document := &osc508.Element{
		Key: "document", Role: osc508.RoleDocument, Label: "README.md",
		Description: fmt.Sprintf("Lines %d to %d of %d",
			first+1, blocks[last()].end(), blocks[len(blocks)-1].end()),
		Actions: []osc508.ActionName{osc508.ActionScrollUp, osc508.ActionScrollDown},
		Bounds:  &osc508.Bounds{Col: 0, Row: 0, Cols: 50, Rows: height},
	}
	for i := top; i <= last(); i++ {
		b := blocks[i]
		element := &osc508.Element{
			Key: key(i), Role: b.role,
			Bounds: &osc508.Bounds{Col: 0, Row: b.row - first, Cols: 50, Rows: b.rows()},
		}
		if b.role == osc508.RoleCode {
			element.Value = b.text // code keeps its line breaks
		} else {
			element.Label = strings.ReplaceAll(b.text, "\n", " ") // they're only there to fit the screen
		}
		if b.role == osc508.RoleHeading {
			element.Level = 2
			if i == 0 {
				element.Level = 1
			}
		}
		document.Children = append(document.Children, element)
	}
	return osc508.Tree{Root: document, Focus: key(current)}
}

func draw() {
	fmt.Print("\x1b[H\x1b[J")
	for i := top; i <= last(); i++ {
		b, marker := blocks[i], " "
		if i == current {
			marker = ">"
		}
		text := b.text
		if b.role == osc508.RoleImage {
			text = drawing
		}
		for _, line := range strings.Split(text, "\n") {
			fmt.Printf("%s %s%s\x1b[0m\r\n", marker, styles[b.role], line)
		}
		fmt.Print("\r\n")
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

// Moves to a block, and scrolls until all of it is on the screen.
func move(to int) {
	current = max(0, min(to, len(blocks)-1))
	top = min(top, current)
	for last() < current {
		top++
	}
}

// Moves to the next or the previous heading, if there is one.
func moveToHeading(step int) {
	for i := current + step; i >= 0 && i < len(blocks); i += step {
		if blocks[i].role == osc508.RoleHeading {
			move(i)
			return
		}
	}
}

func pageDown() {
	next := last() + 1
	if next < len(blocks) {
		top = next
	}
	move(next)
}

func pageUp() {
	before := max(top-1, 0)
	top = 0
	for last() < before {
		top++
	}
	current = top
}

func onKey(key string) {
	switch key {
	case "\x1b[A": // Up
		move(current - 1)
	case "\x1b[B": // Down
		move(current + 1)
	case "\x1b[5~": // Page Up
		pageUp()
	case "\x1b[6~": // Page Down
		pageDown()
	case "\x1b[H": // Home
		move(0)
	case "\x1b[F": // End
		move(len(blocks) - 1)
	case "h":
		moveToHeading(1)
	case "H":
		moveToHeading(-1)
	}
}

func onAction(action osc508.Action) {
	if action.Name == osc508.ActionScrollDown {
		pageDown()
	} else {
		pageUp()
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "reader",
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
