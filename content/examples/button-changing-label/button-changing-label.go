package main

import (
	"fmt"
	"os"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var (
	client  *osc508.Client
	running bool
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	button := &osc508.Element{
		Key:     "server", // stays the same when the label changes
		Role:    osc508.RoleButton,
		Label:   label(),
		Actions: []osc508.ActionName{osc508.ActionClick},
		Bounds:  &osc508.Bounds{Col: 0, Row: 0, Cols: len(label()) + 4, Rows: 1},
	}
	root := &osc508.Element{
		Key: "root", Role: osc508.RoleGroup, Label: "Dev server",
		Children: []*osc508.Element{button},
	}
	return osc508.Tree{Root: root, Focus: "server"}
}

func label() string {
	if running {
		return "Stop server"
	}
	return "Start server"
}

func draw() {
	fmt.Printf("\x1b[H\x1b[J\x1b[7m[ %s ]\x1b[0m\x1b[1;3H", label())
	if client.Wanted() {
		client.Publish(describe())
	}
}

func press() {
	running = !running
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "server",
		OnDemand: func() { events <- func() {} }, // draws again
		OnAction: func(osc508.Action) { events <- press },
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
			switch string(buffer[:n]) {
			case " ", "\r": // Space and Enter
				events <- press
			case "\x03": // Ctrl+C
				events <- func() { running = false }
			}
		}
	}()

	for running {
		draw()
		(<-events)()
	}
}
