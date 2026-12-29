package main

import (
	"fmt"
	"os"
	"strings"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var files = []string{
	"app.ts", "config.ts", "login.css", "login.test.ts", "login.ts",
	"package.json", "README.md", "tsconfig.json",
}

var (
	client  *osc508.Client
	text    string
	caret   int
	isOpen  bool
	current int  // the option that Enter chooses
	inList  bool // whether the user has moved to it with the arrow keys
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	shown := options()
	combobox := &osc508.Element{
		Key:       "file",
		Role:      osc508.RoleCombobox,
		Label:     "File",
		Value:     text,
		Selection: &osc508.Selection{Anchor: caret, Focus: caret},
		Expanded:  osc508.StateOf(len(shown) > 0),
		Bounds:    &osc508.Bounds{Col: 6, Row: 0, Cols: 20, Rows: 1},
	}
	count := &osc508.Element{Key: "status", Role: osc508.RoleStatus, Value: status()}
	root := &osc508.Element{
		Key: "root", Role: osc508.RoleGroup, Label: "File finder",
		Children: []*osc508.Element{combobox, count},
	}
	focus := "file"

	if len(shown) > 0 {
		active := shown[current]
		combobox.Controls = []string{"options"}
		combobox.ActiveDescendant = active
		if inList {
			focus = active
		}

		listbox := &osc508.Element{Key: "options", Role: osc508.RoleListbox, Label: "File"}
		for i, file := range shown {
			listbox.Children = append(listbox.Children, &osc508.Element{
				Key:      file,
				Role:     osc508.RoleOption,
				Label:    file,
				Selected: osc508.StateOf(file == active),
				Pos:      i + 1,
				Size:     len(shown),
				Actions:  []osc508.ActionName{osc508.ActionClick},
				Bounds:   &osc508.Bounds{Col: 0, Row: i + 2, Cols: 27, Rows: 1},
			})
		}
		root.Children = append(root.Children, listbox)
	}
	return osc508.Tree{Root: root, Focus: focus}
}

func options() []string {
	var shown []string
	typed := strings.ToLower(text)
	for _, file := range files {
		if isOpen && strings.HasPrefix(strings.ToLower(file), typed) {
			shown = append(shown, file)
		}
	}
	return shown
}

func status() string {
	count := len(options())
	switch {
	case !isOpen:
		return ""
	case count == 0:
		return "No matches"
	case count == 1:
		return "1 match"
	default:
		return fmt.Sprintf("%d matches", count)
	}
}

func draw() {
	lines := []string{"File: " + text, status()}
	for i, file := range options() {
		if i == current {
			lines = append(lines, "\x1b[7m> "+file+"\x1b[0m")
		} else {
			lines = append(lines, "  "+file)
		}
	}
	fmt.Printf("\x1b[H\x1b[J%s\x1b[1;%dH", strings.Join(lines, "\r\n"), 7+caret)
	if client.Wanted() {
		client.Publish(describe())
	}
}

func choose(file string) {
	text, caret, isOpen, inList = file, len(file), false, false
}

func move(step int) {
	if len(options()) == 0 {
		isOpen = true
		current = 0
		if step == 1 {
			current = -1
		}
	}
	if count := len(options()); count > 0 {
		current = (current + step + count) % count
		inList = true
	}
}

func edit(newText string, newCaret int) {
	text, caret, isOpen, current = newText, newCaret, newText != "", 0
}

func press(key string) {
	switch key {
	case "\x1b[B": // Down
		move(1)
		return
	case "\x1b[A": // Up
		move(-1)
		return
	}

	inList = false // every other key goes back to the field
	shown := options()
	switch {
	case key == "\r": // Enter
		if len(shown) > 0 {
			choose(shown[current])
		}
	case key == "\x1b": // Escape
		if len(shown) > 0 {
			isOpen = false
		} else {
			edit("", 0)
		}
	case key == "\x1b[D": // Left
		caret = max(caret-1, 0)
	case key == "\x1b[C": // Right
		caret = min(caret+1, len(text))
	case key == "\x7f": // Backspace
		if caret > 0 {
			edit(text[:caret-1]+text[caret:], caret-1)
		}
	case len(key) == 1 && key >= " " && key <= "~":
		edit(text[:caret]+key+text[caret:], caret+1)
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "file",
		OnDemand: func() { events <- func() {} }, // draws again
		OnAction: func(a osc508.Action) { events <- func() { choose(a.Key) } },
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
			input := string(buffer[:n])
			if client.Feed(buffer[:n]) {
				continue // a message from the terminal
			}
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
