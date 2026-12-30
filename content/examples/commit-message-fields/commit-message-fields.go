package main

import (
	"fmt"
	"os"
	"slices"
	"strings"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

const (
	left  = 13 // where the fields start
	width = 40 // of a field
)

var (
	fields = []struct {
		key, label string
		row, rows  int
	}{
		{"summary", "Summary", 0, 1},
		{"description", "Description", 2, 4},
	}
	tabOrder = []string{"summary", "description", "commit"}

	client *osc508.Client
	focus  = "summary"
	values = map[string]string{}
	caret  int // in the field that has the focus
	status string
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	root := &osc508.Element{Key: "root", Role: osc508.RoleGroup, Label: "New commit"}
	for _, f := range fields {
		element := &osc508.Element{
			Key: f.key, Role: osc508.RoleTextbox, Label: f.label, Value: values[f.key],
			Actions: []osc508.ActionName{osc508.ActionFocus},
			Bounds:  &osc508.Bounds{Col: left, Row: f.row, Cols: width, Rows: f.rows},
		}
		if f.key == "description" {
			element.Multiline = true
			element.Placeholder = "Optional"
		}
		if f.key == focus {
			element.Selection = &osc508.Selection{Anchor: caret, Focus: caret}
		}
		root.Children = append(root.Children, element)
	}
	root.Children = append(root.Children, &osc508.Element{
		Key: "commit", Role: osc508.RoleButton, Label: "Commit",
		Actions: []osc508.ActionName{osc508.ActionClick},
		Bounds:  &osc508.Bounds{Col: left, Row: 7, Cols: 10, Rows: 1},
	}, &osc508.Element{
		Key: "status", Role: osc508.RoleStatus, Value: status,
	})
	return osc508.Tree{Root: root, Focus: focus}
}

func draw() {
	fmt.Print("\x1b[?25l\x1b[H\x1b[J")
	for _, f := range fields {
		drawAt(0, f.row, f.label+":")
		lines := strings.Split(values[f.key], "\n")
		for i := range f.rows {
			line := ""
			if i < len(lines) {
				line = lines[i]
			}
			drawAt(left, f.row+i, fmt.Sprintf("\x1b[4m%-*s\x1b[0m", width, line))
		}
	}
	if values["description"] == "" {
		drawAt(left, fields[1].row, "\x1b[2;4mOptional\x1b[0m")
	}
	style := ""
	if focus == "commit" {
		style = "\x1b[7m"
	}
	drawAt(left, 7, style+"[ Commit ]\x1b[0m")
	drawAt(left, 9, status)
	if focus != "commit" {
		line, col := position()
		row := fields[slices.Index(tabOrder, focus)].row
		drawAt(left+col, row+line, "\x1b[?25h") // shows the cursor
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func drawAt(col, row int, text string) {
	fmt.Printf("\x1b[%d;%dH%s", row+1, col+1, text)
}

// The line that the caret is on, and how far along it.
func position() (line, col int) {
	before := strings.Split(values[focus][:caret], "\n")
	line = len(before) - 1
	return line, len(before[line])
}

func moveTo(key string) {
	focus = key
	caret = len(values[key])
}

func moveLine(step int) {
	lines := strings.Split(values[focus], "\n")
	line, col := position()
	line += step
	if line < 0 || line >= len(lines) {
		return
	}
	caret = min(col, len(lines[line]))
	for _, other := range lines[:line] {
		caret += len(other) + 1
	}
}

func edit(text string, newCaret int) {
	lines := strings.Split(text, "\n")
	if len(lines) > fields[slices.Index(tabOrder, focus)].rows {
		return
	}
	for _, line := range lines {
		if len(line) >= width {
			return
		}
	}
	values[focus] = text
	caret = newCaret
	status = ""
}

func commit() {
	if values["summary"] == "" {
		status = "Enter a summary first"
		return
	}
	// A real program would run Git.
	status = "Committed: " + values["summary"]
	clear(values)
	caret = 0
}

func press(key string) {
	text := values[focus]
	switch {
	case key == "\t" || key == "\x1b[Z": // Tab and Shift+Tab
		step := 1
		if key != "\t" {
			step = len(tabOrder) - 1
		}
		moveTo(tabOrder[(slices.Index(tabOrder, focus)+step)%len(tabOrder)])
	case focus == "commit":
		if key == " " || key == "\r" { // Space and Enter
			commit()
		}
	case key == "\x1b[D": // Left
		caret = max(caret-1, 0)
	case key == "\x1b[C": // Right
		caret = min(caret+1, len(text))
	case key == "\x1b[A": // Up
		moveLine(-1)
	case key == "\x1b[B": // Down
		moveLine(1)
	case key == "\r" && focus == "summary": // Enter
		commit()
	case key == "\r":
		edit(text[:caret]+"\n"+text[caret:], caret+1)
	case key == "\x7f" && caret > 0: // Backspace
		edit(text[:caret-1]+text[caret:], caret-1)
	case len(key) == 1 && key >= " " && key <= "~":
		edit(text[:caret]+key+text[caret:], caret+1)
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
