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
	noteWidth  = 56
	noteRows   = 5
	fieldWidth = 30
)

var (
	fields = []struct{ key, label string }{
		{"find", "Find"},
		{"replacement", "Replace with"},
	}
	buttons = []struct {
		key, label string
		col        int
	}{
		{"next", "Find Next", 13},
		{"replace", "Replace", 27},
		{"close", "Close", 39},
	}
	// While the dialog is open.
	tabOrder = []string{"find", "replacement", "next", "replace", "close", "note"}

	client *osc508.Client
	opened bool
	focus  = "note"
	values = map[string]string{
		"note": `Boil the potatoes in the stock.
Fry the leeks in butter.
Add the leeks to the stock.
Serve with bread.`,
	}
	selections = map[string]osc508.Selection{} // Focus is the caret
	status     string
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	selection := selections["note"]
	// The note is always here, also while the dialog is open.
	children := []*osc508.Element{{
		Key: "note", Role: osc508.RoleTextbox, Label: "Note",
		Multiline: true, Value: values["note"], Selection: &selection,
		Actions: []osc508.ActionName{osc508.ActionFocus},
		Bounds:  &osc508.Bounds{Cols: noteWidth, Rows: noteRows},
	}}
	if opened {
		dialog := &osc508.Element{
			Key: "dialog", Role: osc508.RoleDialog, Label: "Find and Replace",
			Actions: []osc508.ActionName{osc508.ActionDismiss},
			Bounds:  &osc508.Bounds{Col: 0, Row: 6, Cols: 56, Rows: 6},
		}
		for i, f := range fields {
			dialog.Children = append(dialog.Children, field(f.key, f.label, 7+i))
		}
		dialog.Children = append(dialog.Children, &osc508.Element{
			Key: "status", Role: osc508.RoleStatus, Value: status,
		})
		for _, b := range buttons {
			dialog.Children = append(dialog.Children, button(b.key, b.label, b.col))
		}
		children = append(children, dialog)
	}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleGroup, Label: "Notes", Children: children,
		},
		Focus: focus,
	}
}

func field(key, label string, row int) *osc508.Element {
	element := &osc508.Element{
		Key: key, Role: osc508.RoleTextbox, Label: label, Value: values[key],
		Actions: []osc508.ActionName{osc508.ActionFocus},
		Bounds:  &osc508.Bounds{Col: 16, Row: row, Cols: fieldWidth, Rows: 1},
	}
	if key == focus {
		selection := selections[key]
		element.Selection = &selection
	}
	return element
}

func button(key, label string, col int) *osc508.Element {
	return &osc508.Element{
		Key: key, Role: osc508.RoleButton, Label: label,
		Actions: []osc508.ActionName{osc508.ActionClick},
		Bounds:  &osc508.Bounds{Col: col, Row: 10, Cols: len(label) + 4, Rows: 1},
	}
}

func draw() {
	note := values["note"]
	start, end := selected("note")
	note = note[:start] + "\x1b[7m" + note[start:end] + "\x1b[0m" + note[end:]
	fmt.Print("\x1b[?25l\x1b[H\x1b[J" + strings.ReplaceAll(note, "\n", "\r\n"))
	if opened {
		drawAt(0, 6, "┌─ Find and Replace "+strings.Repeat("─", 35)+"┐")
		for row := 7; row < 11; row++ {
			drawAt(0, row, "│"+strings.Repeat(" ", 54)+"│")
		}
		drawAt(0, 11, "└"+strings.Repeat("─", 54)+"┘")
		for i, f := range fields {
			text := fmt.Sprintf("%13s \x1b[4m%-*s\x1b[0m", f.label+":", fieldWidth, values[f.key])
			drawAt(2, 7+i, text)
		}
		drawAt(2, 9, status)
		for _, b := range buttons {
			style := ""
			if b.key == focus {
				style = "\x1b[7m"
			}
			drawAt(b.col, 10, fmt.Sprintf("%s[ %s ]\x1b[0m", style, b.label))
		}
	} else {
		drawAt(0, 6, "Ctrl+F: Find and Replace")
	}
	caret := selections[focus].Focus
	if focus == "note" {
		row, col := position(caret)
		drawAt(col, row, "\x1b[?25h") // shows the cursor
	} else if inField() {
		drawAt(16+caret, 7+slices.Index(tabOrder, focus), "\x1b[?25h")
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func drawAt(col, row int, text string) {
	fmt.Printf("\x1b[%d;%dH%s", row+1, col+1, text)
}

func inField() bool {
	return focus == "find" || focus == "replacement"
}

// The row and column of a place in the note.
func position(offset int) (row, col int) {
	before := values["note"][:offset]
	return strings.Count(before, "\n"), offset - strings.LastIndex(before, "\n") - 1
}

// Where the selection starts and ends.
func selected(key string) (start, end int) {
	selection := selections[key]
	return min(selection.Anchor, selection.Focus), max(selection.Anchor, selection.Focus)
}

func moveTo(key string) {
	focus = key
}

func click(key string) {
	switch key {
	case "next":
		status = findNext()
	case "replace":
		start, end := selected("note")
		if start < end && values["note"][start:end] == values["find"] {
			replaceSelection("note", values["replacement"])
			status = "Replaced. " + findNext()
		} else {
			status = findNext()
		}
	case "close":
		opened = false
		moveTo("note")
	}
}

// Selects the next match in the note, and returns what to say about it.
func findNext() string {
	note, text := values["note"], values["find"]
	_, from := selected("note")
	start := strings.Index(note[from:], text)
	if start >= 0 {
		start += from
	} else {
		start = strings.Index(note, text) // from the top again
	}
	if text == "" || start < 0 {
		return "No matches"
	}
	selections["note"] = osc508.Selection{Anchor: start, Focus: start + len(text)}
	row, _ := position(start)
	return fmt.Sprintf("Line %d: %s", row+1, strings.Split(note, "\n")[row])
}

func replaceSelection(key, text string) {
	start, end := selected(key)
	values[key] = values[key][:start] + text + values[key][end:]
	moveCaret(key, start+len(text))
}

func moveCaret(key string, caret int) {
	selections[key] = osc508.Selection{Anchor: caret, Focus: caret}
}

func press(key string) {
	switch {
	case key == "\x06": // Ctrl+F
		opened = true
		status = ""
		moveTo("find")
	case opened && (key == "\t" || key == "\x1b[Z"): // Tab and Shift+Tab
		step := 1
		if key != "\t" {
			step = len(tabOrder) - 1
		}
		moveTo(tabOrder[(slices.Index(tabOrder, focus)+step)%len(tabOrder)])
	case focus == "note":
		edit(key)
	case key == "\x1b": // Escape
		click("close")
	case inField():
		if key == "\r" { // Enter
			click("next")
		} else {
			edit(key)
		}
	case key == " " || key == "\r": // Space and Enter
		click(focus)
	}
}

// Handles a key in the note or in a field.
func edit(key string) {
	text := values[focus]
	caret := selections[focus].Focus
	lines := strings.Split(text, "\n")
	switch {
	case key == "\x1b[D": // Left
		moveCaret(focus, max(caret-1, 0))
	case key == "\x1b[C": // Right
		moveCaret(focus, min(caret+1, len(text)))
	case (key == "\x1b[A" || key == "\x1b[B") && focus == "note": // Up and Down
		row, col := position(caret)
		if key == "\x1b[B" {
			row++
		} else {
			row--
		}
		if row >= 0 && row < len(lines) {
			before := 0
			for _, line := range lines[:row] {
				before += len(line) + 1
			}
			moveCaret(focus, before+min(col, len(lines[row])))
		}
	case key == "\x7f": // Backspace
		if start, end := selected(focus); start == end {
			selections[focus] = osc508.Selection{Anchor: max(start-1, 0), Focus: end}
		}
		replaceSelection(focus, "")
	case key == "\r": // Enter
		if len(lines) < noteRows {
			replaceSelection(focus, "\n")
		}
	case len(key) == 1 && key >= " " && key <= "~":
		width := fieldWidth
		if focus == "note" {
			width = noteWidth
		}
		if len(lines[strings.Count(text[:caret], "\n")]) < width-1 {
			replaceSelection(focus, key)
		}
	}
}

func onAction(action osc508.Action) {
	switch action.Name {
	case osc508.ActionDismiss:
		click("close")
	case osc508.ActionFocus:
		moveTo(action.Key)
	default:
		click(action.Key)
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "notes",
		OnDemand: func() { events <- func() {} }, // draws again
		OnAction: func(action osc508.Action) { events <- func() { onAction(action) } },
	})

	terminal, err := term.MakeRaw(0)
	if err != nil {
		panic(err)
	}
	defer term.Restore(0, terminal)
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
