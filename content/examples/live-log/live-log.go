package main

import (
	"fmt"
	"os"
	"time"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var steps = []string{
	"Built in 12 seconds",
	"All 48 tests passed",
	"Uploaded 3 files",
	"Deploy finished",
}

const gap = 3 * time.Second // between two steps

var (
	client      *osc508.Client
	log         []string
	isDeploying bool
)

// Everything that changes the program runs here, one at a time.
var events = make(chan func(), 64)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	button := &osc508.Element{
		Key: "deploy", Role: osc508.RoleButton, Label: "Deploy",
		Actions: []osc508.ActionName{osc508.ActionClick},
		Bounds:  &osc508.Bounds{Col: 0, Row: 0, Cols: 10, Rows: 1},
	}
	// It isn't live. Each new line is announced by itself instead.
	progress := &osc508.Element{Key: "log", Role: osc508.RoleLog, Label: "Progress"}
	for i, line := range log {
		progress.Children = append(progress.Children, &osc508.Element{
			Key: fmt.Sprintf("line %d", i), Role: osc508.RoleText, Label: line,
			Bounds: &osc508.Bounds{Col: 0, Row: i + 2, Cols: len(line), Rows: 1},
		})
	}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleGroup, Label: "Website",
			Children: []*osc508.Element{button, progress},
		},
		Focus: "deploy",
	}
}

func draw() {
	fmt.Print("\x1b[H\x1b[J\x1b[7m[ Deploy ]\x1b[0m\r\n")
	for _, line := range log {
		fmt.Printf("\r\n%s", line)
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func deploy() {
	if isDeploying {
		return
	}
	log = nil
	isDeploying = true
	time.AfterFunc(gap, func() { events <- tick })
}

// Runs when a step is done.
func tick() {
	line := steps[len(log)]
	log = append(log, line)
	client.Announce(line, osc508.PriorityPolite)
	isDeploying = len(log) < len(steps)
	if isDeploying {
		time.AfterFunc(gap, func() { events <- tick })
	}
}

func onKey(key string) {
	if key == " " || key == "\r" { // Space and Enter
		deploy()
	}
}

func main() {
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "deploy",
		OnDemand: func() { events <- func() {} }, // draws again
		OnAction: func(action osc508.Action) { events <- func() { deploy() } },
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
