package main

import (
	"fmt"
	"os"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var (
	client   *osc508.Client
	commands = 42
	opened   bool
	focus    = "open"
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	root := &osc508.Element{Key: "root", Role: osc508.RoleGroup, Label: "History"}
	if opened {
		// Only the dialog, and not what's behind it.
		root.Children = []*osc508.Element{{
			Key:         "dialog",
			Role:        osc508.RoleAlertDialog,
			Label:       "Clear history?",
			DescribedBy: []string{"message"},
			Actions:     []osc508.ActionName{osc508.ActionDismiss},
			Bounds:      &osc508.Bounds{Col: 2, Row: 4, Cols: 30, Rows: 5},
			Children: []*osc508.Element{
				text("message", "You can't undo this.", 4, 5),
				button("cancel", "Cancel", 4, 7),
				button("clear", "Clear", 15, 7),
			},
		}}
	} else {
		root.Children = []*osc508.Element{
			text("count", fmt.Sprintf("%d commands", commands), 0, 0),
			button("open", "Clear history", 0, 2),
		}
	}
	return osc508.Tree{Root: root, Focus: focus}
}

func text(key, label string, col, row int) *osc508.Element {
	return &osc508.Element{
		Key: key, Role: osc508.RoleText, Label: label,
		Bounds: &osc508.Bounds{Col: col, Row: row, Cols: len(label), Rows: 1},
	}
}

func button(key, label string, col, row int) *osc508.Element {
	return &osc508.Element{
		Key: key, Role: osc508.RoleButton, Label: label,
		Actions: []osc508.ActionName{osc508.ActionClick},
		Bounds:  &osc508.Bounds{Col: col, Row: row, Cols: len(label) + 4, Rows: 1},
	}
}

func draw() {
	fmt.Printf("\x1b[H\x1b[J%d commands", commands)
	drawButton("open", "Clear history", 0, 2)
	if opened {
		fmt.Print("\x1b[5;3H┌─ Clear history? ───────────┐")
		fmt.Print("\x1b[6;3H│ You can't undo this.       │")
		fmt.Print("\x1b[7;3H│                            │")
		fmt.Print("\x1b[8;3H│                            │")
		fmt.Print("\x1b[9;3H└────────────────────────────┘")
		drawButton("cancel", "Cancel", 4, 7)
		drawButton("clear", "Clear", 15, 7)
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func drawButton(key, label string, col, row int) {
	style := ""
	if key == focus {
		style = "\x1b[7m"
	}
	fmt.Printf("\x1b[%d;%dH%s[ %s ]\x1b[0m", row+1, col+1, style, label)
}

func press(key string) {
	if key == "open" {
		opened = true
		focus = "cancel"
		return
	}
	if key == "clear" {
		commands = 0
	}
	opened = false
	focus = "open" // back to the button that opened the dialog
}

func onKey(key string) {
	switch {
	case key == " " || key == "\r": // Space and Enter
		press(focus)
	case opened && key == "\x1b": // Escape
		press("cancel")
	case opened && (key == "\t" || key == "\x1b[Z"): // Tab and Shift+Tab
		if focus == "cancel" {
			focus = "clear"
		} else {
			focus = "cancel"
		}
	}
}

func onAction(action osc508.Action) {
	if action.Name == osc508.ActionDismiss {
		press("cancel")
	} else {
		press(action.Key)
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "history",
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
