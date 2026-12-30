package main

import (
	"fmt"
	"os"
	"strings"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

const (
	left  = 9  // where the field starts
	width = 40 // of the field
)

var (
	client *osc508.Client
	focus  = "summary"
	value  string
	caret  int // in the field
	status string
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	field := &osc508.Element{
		Key: "summary", Role: osc508.RoleTextbox, Label: "Summary", Value: value,
		Actions: []osc508.ActionName{osc508.ActionFocus},
		Bounds:  &osc508.Bounds{Col: left, Row: 0, Cols: width, Rows: 1},
	}
	if focus == "summary" {
		field.Selection = &osc508.Selection{Anchor: caret, Focus: caret}
	}
	button := &osc508.Element{
		Key: "commit", Role: osc508.RoleButton, Label: "Commit",
		Actions: []osc508.ActionName{osc508.ActionClick},
		Bounds:  &osc508.Bounds{Col: left, Row: 2, Cols: 10, Rows: 1},
	}
	result := &osc508.Element{Key: "status", Role: osc508.RoleStatus, Value: status}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleGroup, Label: "New commit",
			Children: []*osc508.Element{field, button, result},
		},
		Focus: focus,
	}
}

func draw() {
	fmt.Print("\x1b[?25l\x1b[H\x1b[J")
	drawAt(0, 0, "Summary:")
	drawAt(left, 0, fmt.Sprintf("\x1b[4m%-*s\x1b[0m", width, value))
	style := ""
	if focus == "commit" {
		style = "\x1b[7m"
	}
	drawAt(left, 2, style+"[ Commit ]\x1b[0m")
	drawAt(left, 4, status)
	if focus == "summary" {
		drawAt(left+caret, 0, "\x1b[?25h") // shows the cursor
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func drawAt(col, row int, text string) {
	fmt.Printf("\x1b[%d;%dH%s", row+1, col+1, text)
}

func moveTo(key string) {
	focus = key
	caret = len(value)
}

func edit(text string, newCaret int) {
	if len(text) >= width {
		return
	}
	value = text
	caret = newCaret
	status = ""
}

func commit() {
	if value == "" {
		status = "Enter a summary first"
		return
	}
	// A real program would run Git.
	status = "Committed: " + value
	value = ""
	caret = 0
}

func press(key string) {
	switch {
	case key == "\t" || key == "\x1b[Z": // Tab and Shift+Tab
		if focus == "commit" {
			moveTo("summary")
		} else {
			moveTo("commit")
		}
	case focus == "commit":
		if key == " " || key == "\r" { // Space and Enter
			commit()
		}
	case key == "\x1b[D": // Left
		caret = max(caret-1, 0)
	case key == "\x1b[C": // Right
		caret = min(caret+1, len(value))
	case key == "\r": // Enter
		commit()
	case key == "\x7f" && caret > 0: // Backspace
		edit(value[:caret-1]+value[caret:], caret-1)
	case len(key) == 1 && key >= " " && key <= "~":
		edit(value[:caret]+key+value[caret:], caret+1)
	}
}

func onAction(action osc508.Action) {
	if action.Name == osc508.ActionFocus {
		moveTo(action.Key)
	} else {
		commit()
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "commit",
		OnDemand: func() { events <- func() {} }, // draws again
		OnAction: func(action osc508.Action) { events <- func() { onAction(action) } },
	})

	terminal, err := term.MakeRaw(int(os.Stdin.Fd()))
	if err != nil {
		panic(err)
	}
	defer term.Restore(int(os.Stdin.Fd()), terminal)
	fmt.Print("\x1b[?1049h") // the alternate screen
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
			input := string(buffer[:n])
			events <- func() {
				if strings.Contains(input, "\x03") { // Ctrl+C
					running = false
				} else if strings.HasPrefix(input, "\x1b") {
					press(input)
				} else {
					for _, key := range input {
						press(string(key))
					}
				}
			}
		}
	}()

	for running {
		draw()
		(<-events)()
	}
}
