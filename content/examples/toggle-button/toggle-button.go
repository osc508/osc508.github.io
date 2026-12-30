package main

import (
	"fmt"
	"os"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var styles = []string{"Bold", "Italic", "Underline"}

var (
	client *osc508.Client
	on     = map[string]bool{"Bold": true}
	focus  int
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	group := &osc508.Element{Key: "formatting", Role: osc508.RoleGroup, Label: "Formatting"}
	col := 0
	for _, style := range styles {
		width := len(style) + 4
		group.Children = append(group.Children, &osc508.Element{
			Key:     style,
			Role:    osc508.RoleButton,
			Label:   style,                     // without the asterisks
			Pressed: osc508.StateOf(on[style]), // also when it's false
			Actions: []osc508.ActionName{osc508.ActionClick},
			Bounds:  &osc508.Bounds{Col: col, Row: 1, Cols: width, Rows: 1},
		})
		col += width + 1
	}
	return osc508.Tree{Root: group, Focus: styles[focus]}
}

func draw() {
	fmt.Print("\x1b[H\x1b[JFormatting\r\n")
	for i, style := range styles {
		colour, mark := "", " "
		if i == focus {
			colour = "\x1b[7m"
		}
		if on[style] {
			mark = "*"
		}
		fmt.Printf("%s[%s%s%s]\x1b[0m ", colour, mark, style, mark)
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func toggle(style string) {
	on[style] = !on[style]
}

func onKey(key string) {
	switch key {
	case " ", "\r":
		toggle(styles[focus])
	case "\t":
		focus = (focus + 1) % len(styles)
	case "\x1b[Z": // Shift+Tab
		focus = (focus + len(styles) - 1) % len(styles)
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "formatting",
		OnDemand: func() { events <- func() {} }, // draws again
		OnAction: func(action osc508.Action) { events <- func() { toggle(action.Key) } },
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
