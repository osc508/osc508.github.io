package main

import (
	"fmt"
	"os"
	"slices"
	"strings"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var names = []string{"groceries.txt", "to-do.txt", "birthdays.txt"}

var files = map[string][]string{
	"groceries.txt": {"Oat milk and bread", "Tomatoes", "Dark chocolate"},
	"to-do.txt":     {"Water the plants", "Call Sam", "Book a train to Malmö"},
	"birthdays.txt": {"Kim, 4 March", "Ada, 19 June", "Sam, 2 November"},
}

const (
	total = 50 // columns for both panes
	least = 20 // percent for the left pane
	most  = 80
	step  = 10
)

var (
	client     *osc508.Client
	split      = 40 // percent for the left pane
	current    int
	onSplitter bool // whether the focus is on the splitter instead of the list
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	cols := total * split / 100
	list := &osc508.Element{Key: "files", Role: osc508.RoleListbox, Label: "Files"}
	for i, name := range names {
		list.Children = append(list.Children, &osc508.Element{
			Key: name, Role: osc508.RoleOption,
			Label:    name, // the whole name, even if the pane is too narrow for it
			Selected: osc508.StateOf(i == current),
			Pos:      i + 1, Size: len(names),
			Actions: []osc508.ActionName{osc508.ActionClick},
			Bounds:  &osc508.Bounds{Col: 0, Row: i, Cols: cols, Rows: 1},
		})
	}
	num, low, high, by := float64(split), float64(least), float64(most), float64(step)
	splitter := &osc508.Element{
		Key: "splitter", Role: osc508.RoleSeparator,
		Label: "Files", // the pane that it makes wider
		Num:   &num, Min: &low, Max: &high, Step: &by,
		Controls: []string{"files"},
		Actions:  []osc508.ActionName{osc508.ActionIncrement, osc508.ActionDecrement},
		Bounds:   &osc508.Bounds{Col: cols, Row: 0, Cols: 1, Rows: len(names)},
	}
	name := names[current]
	preview := &osc508.Element{Key: "preview", Role: osc508.RoleGroup, Label: name}
	for i, line := range files[name] {
		preview.Children = append(preview.Children, &osc508.Element{
			Key: fmt.Sprintf("line %d", i), Role: osc508.RoleText, Label: line,
		})
	}
	focus := name
	if onSplitter {
		focus = "splitter"
	}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleRegion, Label: "Notes",
			Children: []*osc508.Element{list, splitter, preview},
		},
		Focus: focus,
	}
}

func draw() {
	fmt.Print("\x1b[H\x1b[J")
	cols := total * split / 100
	for i, name := range names {
		marker, style, bar := " ", "", "│"
		if i == current {
			marker = ">"
		}
		if onSplitter {
			bar = "\x1b[7m│"
		} else if i == current {
			style = "\x1b[7m"
		}
		left := fit(marker+" "+name, cols)
		right := fit(files[names[current]][i], total-cols)
		fmt.Printf("%s%s\x1b[0m%s\x1b[0m %s\r\n", style, left, bar, right)
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

// Cuts the text off or adds spaces to it, so that it fills the pane.
func fit(text string, cols int) string {
	runes := []rune(text + strings.Repeat(" ", cols))
	return string(runes[:cols])
}

func resize(to int) {
	split = max(least, min(to, most))
}

func onKey(key string) {
	switch {
	case key == "\t" || key == "\x1b[Z": // Tab and Shift+Tab
		onSplitter = !onSplitter
	case onSplitter:
		pressOnSplitter(key)
	case key == "\x1b[A": // Up
		current = max(current-1, 0)
	case key == "\x1b[B": // Down
		current = min(current+1, len(names)-1)
	}
}

func pressOnSplitter(key string) {
	switch key {
	case "\x1b[D": // Left
		resize(split - step)
	case "\x1b[C": // Right
		resize(split + step)
	case "\x1b[H": // Home
		resize(least)
	case "\x1b[F": // End
		resize(most)
	}
}

func onAction(action osc508.Action) {
	switch action.Name {
	case osc508.ActionIncrement:
		resize(split + step)
	case osc508.ActionDecrement:
		resize(split - step)
	default:
		current = slices.Index(names, action.Key)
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
