package main

import (
	"fmt"
	"os"
	"time"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

const (
	length = 20              // seconds
	gap    = 1 * time.Second // between two ticks
)

var (
	client  *osc508.Client
	left    = length
	running bool
	next    *time.Timer // the next tick
	focus   = "start"
	status  string
)

// Everything that changes the program runs here, one at a time.
var events = make(chan func(), 64)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	click := []osc508.ActionName{osc508.ActionClick}
	children := []*osc508.Element{
		{
			// It isn't live, or the user would hear every second.
			Key: "timer", Role: osc508.RoleTimer, Label: "Tea", Value: clock(),
			Bounds: &osc508.Bounds{Col: 0, Row: 0, Cols: 9, Rows: 1},
		},
		{
			Key: "start", Role: osc508.RoleButton, Label: startLabel(), Actions: click,
			Bounds: &osc508.Bounds{Col: 0, Row: 2, Cols: 9, Rows: 1},
		},
		{
			Key: "reset", Role: osc508.RoleButton, Label: "Reset", Actions: click,
			Bounds: &osc508.Bounds{Col: 10, Row: 2, Cols: 9, Rows: 1},
		},
		{Key: "status", Role: osc508.RoleStatus, Value: status},
	}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleGroup, Label: "Kitchen timer", Children: children,
		},
		Focus: focus,
	}
}

func startLabel() string {
	if running {
		return "Pause"
	}
	return "Start"
}

// The time that's left, for the screen.
func clock() string {
	return fmt.Sprintf("%d:%02d", left/60, left%60)
}

// The time that's left, in words.
func spoken() string {
	if left == 1 {
		return "1 second left"
	}
	return fmt.Sprintf("%d seconds left", left)
}

func draw() {
	style := map[string]string{focus: "\x1b[7m"}
	fmt.Printf("\x1b[H\x1b[JTea  %s\r\n\r\n", clock())
	fmt.Printf("%s[ %s ]\x1b[0m ", style["start"], startLabel())
	fmt.Printf("%s[ Reset ]\x1b[0m\r\n\r\n%s", style["reset"], status)
	if client.Wanted() {
		client.Publish(describe())
	}
}

func start() {
	running = true
	next = time.AfterFunc(gap, func() { events <- tick })
}

func pause() {
	if running {
		running = false
		next.Stop()
	}
}

// Runs every second.
func tick() {
	if !running {
		return
	}
	left--
	if left == 10 {
		client.Announce(spoken(), osc508.PriorityPolite)
	}
	if left == 0 {
		running = false
		status = "Your tea is ready"
		return
	}
	start()
}

func press(key string) {
	if key == "start" && running {
		pause()
		return
	}
	pause()
	if key == "reset" || left == 0 {
		left = length
		status = ""
	}
	if key == "start" {
		start()
	}
}

func onKey(key string) {
	switch key {
	case "\t", "\x1b[Z": // Tab and Shift+Tab
		if focus == "start" {
			focus = "reset"
		} else {
			focus = "start"
		}
	case " ", "\r": // Space and Enter
		press(focus)
	case "t":
		client.Announce(spoken(), osc508.PriorityPolite)
	}
}

func main() {
	open := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "tea",
		OnDemand: func() { events <- func() {} }, // draws again
		OnAction: func(action osc508.Action) { events <- func() { press(action.Key) } },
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
				events <- func() { open = false }
			} else {
				events <- func() { onKey(key) }
			}
		}
	}()

	for open {
		draw()
		(<-events)()
	}
}
