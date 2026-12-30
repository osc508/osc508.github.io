package main

import (
	"fmt"
	"os"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

type commit struct{ hash, author, message string }

var commits = []commit{
	{"4e0e2c1", "Ada", "Fix login redirect"},
	{"c5ff174", "Sam", "Add dark mode"},
	{"91b3d07", "Ada", "Speed up search"},
	{"e27a6f5", "Kim", "Update the install guide"},
	{"0d48c9b", "Sam", "Remove unused icons"},
	{"7fa15e2", "Kim", "Sort invoices by date"},
	{"b60c83d", "Ada", "Handle empty passwords"},
	{"3c9e7a4", "Sam", "Translate the menu"},
	{"a8d2f16", "Kim", "Cache profile pictures"},
	{"5b71e0c", "Ada", "Create the project"},
}

const rows = 5 // how many commits fit on the screen

var (
	client  *osc508.Client
	current int
	top     int // the first commit on the screen
	status  string
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	listbox := &osc508.Element{Key: "commits", Role: osc508.RoleListbox, Label: "Commits"}
	for i := top; i < top+rows; i++ { // only the commits on the screen
		c := commits[i]
		listbox.Children = append(listbox.Children, &osc508.Element{
			Key:         c.hash,
			Role:        osc508.RoleOption,
			Label:       c.message,
			Description: c.author + ", " + c.hash,
			Selected:    osc508.StateOf(i == current),
			Pos:         i + 1,
			Size:        len(commits),
			Actions:     []osc508.ActionName{osc508.ActionClick},
			Bounds:      &osc508.Bounds{Col: 0, Row: i - top + 1, Cols: 44, Rows: 1},
		})
	}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleGroup, Label: "Commit picker",
			Children: []*osc508.Element{
				listbox,
				{Key: "status", Role: osc508.RoleStatus, Value: status},
			},
		},
		Focus: commits[current].hash,
	}
}

func draw() {
	fmt.Print("\x1b[H\x1b[J┌─ Commits ────────────────────────────────┐\r\n")
	for i := top; i < top+rows; i++ {
		c := commits[i]
		marker := " "
		if i == current {
			marker = ">"
		}
		fmt.Printf("│ %s %s %s %-26s │\r\n", marker, c.hash, c.author, c.message)
	}
	fmt.Print("└──────────────────────────────────────────┘\r\n")
	fmt.Print(status)
	if client.Wanted() {
		client.Publish(describe())
	}
}

func move(to int) {
	current = max(0, min(to, len(commits)-1))
	top = max(current-rows+1, min(top, current)) // scrolls it into view
}

func pick() {
	status = "Checked out " + commits[current].hash
}

func onKey(key string) {
	switch key {
	case "\x1b[A": // Up
		move(current - 1)
	case "\x1b[B": // Down
		move(current + 1)
	case "\x1b[H": // Home
		move(0)
	case "\x1b[F": // End
		move(len(commits) - 1)
	case "\r": // Enter
		pick()
	}
}

func onAction(action osc508.Action) {
	for i, c := range commits {
		if c.hash == action.Key {
			move(i)
			pick()
		}
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "commits",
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
