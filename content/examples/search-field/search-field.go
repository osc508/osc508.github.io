package main

import (
	"fmt"
	"os"
	"slices"
	"strings"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var notes = []string{
	"Book list",
	"Bread recipe",
	"Budget for May",
	"Garden plan",
	"Holiday packing list",
	"Meeting with Sam",
	"Packing for Oslo",
	"Piano practice",
}

const (
	left  = 8  // where the field starts
	width = 24 // of the field
)

var (
	client  *osc508.Client
	text    string
	caret   int  // in the field
	inList  bool // whether the focus is in the list instead of the field
	current int  // the note that the focus is on there
	opened  string
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	shown := matches()
	focus := "search"
	field := &osc508.Element{
		Key: "search", Role: osc508.RoleSearchbox, Label: "Search", Value: text,
		Actions: []osc508.ActionName{osc508.ActionFocus},
		Bounds:  &osc508.Bounds{Col: left, Row: 0, Cols: width, Rows: 1},
	}
	if inList {
		focus = shown[current]
	} else {
		field.Selection = &osc508.Selection{Anchor: caret, Focus: caret}
	}
	result := &osc508.Element{Key: "status", Role: osc508.RoleStatus, Value: status()}
	children := []*osc508.Element{field, result}
	if len(shown) > 0 {
		field.Controls = []string{"notes"}
		list := &osc508.Element{Key: "notes", Role: osc508.RoleListbox, Label: "Notes"}
		for i, note := range shown {
			list.Children = append(list.Children, &osc508.Element{
				Key: note, Role: osc508.RoleOption, Label: note,
				Selected: osc508.StateOf(inList && i == current),
				Pos:      i + 1, Size: len(shown),
				Actions: []osc508.ActionName{osc508.ActionClick},
				Bounds:  &osc508.Bounds{Col: 0, Row: i + 3, Cols: left + width, Rows: 1},
			})
		}
		children = append(children, list)
	}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleGroup, Label: "Notebook", Children: children,
		},
		Focus: focus,
	}
}

// The notes that have the text in their name.
func matches() []string {
	var shown []string
	for _, note := range notes {
		if strings.Contains(strings.ToLower(note), strings.ToLower(text)) {
			shown = append(shown, note)
		}
	}
	return shown
}

func status() string {
	if opened != "" {
		return "Opened " + opened
	}
	switch count := len(matches()); count {
	case 0:
		return "No notes"
	case 1:
		return "1 note"
	default:
		return fmt.Sprintf("%d notes", count)
	}
}

func draw() {
	fmt.Printf("\x1b[H\x1b[JSearch: \x1b[4m%-*s\x1b[0m\r\n%s\r\n", width, text, status())
	for i, note := range matches() {
		if inList && i == current {
			fmt.Printf("\r\n\x1b[7m> %s\x1b[0m", note)
		} else {
			fmt.Printf("\r\n  %s", note)
		}
	}
	// Leaves the cursor where the focus is.
	if inList {
		fmt.Printf("\x1b[%d;1H", current+4)
	} else {
		fmt.Printf("\x1b[1;%dH", left+caret+1)
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func edit(newText string, newCaret int) {
	if len(newText) >= width {
		return
	}
	text = newText
	caret = newCaret
	current = 0
	opened = ""
}

func pressInList(key string) {
	switch key {
	case "\x1b[A": // Up
		current = max(current-1, 0)
	case "\x1b[B": // Down
		current = min(current+1, len(matches())-1)
	case "\r": // Enter
		opened = matches()[current]
	case "\t", "\x1b[Z", "\x1b", "/": // Tab, Shift+Tab, Escape
		inList = false
	}
}

func pressInField(key string) {
	switch {
	case key == "\t" || key == "\x1b[Z" || key == "\x1b[B": // Tab, Shift+Tab and Down
		inList = len(matches()) > 0
	case key == "\x1b": // Escape
		edit("", 0)
	case key == "\x1b[D": // Left
		caret = max(caret-1, 0)
	case key == "\x1b[C": // Right
		caret = min(caret+1, len(text))
	case key == "\x7f" && caret > 0: // Backspace
		edit(text[:caret-1]+text[caret:], caret-1)
	case len(key) == 1 && key >= " " && key <= "~":
		edit(text[:caret]+key+text[caret:], caret+1)
	}
}

func press(key string) {
	if inList {
		pressInList(key)
	} else {
		pressInField(key)
	}
}

func onAction(action osc508.Action) {
	inList = action.Name == osc508.ActionClick
	if inList {
		current = slices.Index(matches(), action.Key)
		opened = action.Key
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "notebook",
		OnDemand: func() { events <- func() {} }, // draws again
		OnAction: func(action osc508.Action) { events <- func() { onAction(action) } },
	})

	terminal, err := term.MakeRaw(int(os.Stdin.Fd()))
	if err != nil {
		panic(err)
	}
	defer term.Restore(int(os.Stdin.Fd()), terminal)
	fmt.Print("\x1b[?1049h") // the alternate screen
	defer fmt.Print("\x1b[?1049l")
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
