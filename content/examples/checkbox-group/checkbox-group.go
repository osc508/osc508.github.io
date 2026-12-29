package main

import (
	"fmt"
	"os"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var options = []string{"Follow redirects", "Verify certificates", "Send cookies", "Use a proxy"}

var (
	client  *osc508.Client
	checked = map[string]bool{"Follow redirects": true, "Verify certificates": true}
	focus   int
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	group := &osc508.Element{Key: "request", Role: osc508.RoleGroup, Label: "Request options"}
	for i, option := range options {
		group.Children = append(group.Children, &osc508.Element{
			Key:     option,
			Role:    osc508.RoleCheckbox,
			Label:   option, // without the brackets around the x
			Checked: osc508.StateOf(checked[option]),
			Actions: []osc508.ActionName{osc508.ActionClick},
			Bounds:  &osc508.Bounds{Col: 0, Row: i + 1, Cols: len(option) + 4, Rows: 1},
		})
	}
	return osc508.Tree{Root: group, Focus: options[focus]}
}

func draw() {
	fmt.Print("\x1b[H\x1b[JRequest options\r\n")
	for i, option := range options {
		style, mark := "", " "
		if i == focus {
			style = "\x1b[7m"
		}
		if checked[option] {
			mark = "x"
		}
		fmt.Printf("%s[%s] %s\x1b[0m\r\n", style, mark, option)
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func toggle(option string) {
	checked[option] = !checked[option]
}

func onKey(key string) {
	switch key {
	case " ":
		toggle(options[focus])
	case "\t":
		focus = (focus + 1) % len(options)
	case "\x1b[Z": // Shift+Tab
		focus = (focus + len(options) - 1) % len(options)
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "request",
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
