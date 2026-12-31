package main

import (
	"fmt"
	"os"
	"slices"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var (
	tabs    = []string{"General", "Display", "Sound"}
	cols    = []int{0, 10, 20} // where each tab starts on the screen
	options = [][]string{
		{"Save when I leave", "Check spelling"},
		{"Line numbers", "Wrap long lines"},
		{"Ring the bell", "Typing sounds"},
	}
)

var (
	client  *osc508.Client
	tab     int
	focus   = "General" // a tab or an option
	checked = map[string]bool{"Save when I leave": true, "Line numbers": true}
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	tablist := &osc508.Element{Key: "tabs", Role: osc508.RoleTabList, Label: "Settings"}
	for i, name := range tabs {
		tablist.Children = append(tablist.Children, &osc508.Element{
			Key:      name,
			Role:     osc508.RoleTab,
			Label:    name,
			Selected: osc508.StateOf(i == tab),
			Pos:      i + 1,
			Size:     len(tabs),
			Actions:  []osc508.ActionName{osc508.ActionClick},
			Bounds:   &osc508.Bounds{Col: cols[i], Row: 0, Cols: len(name) + 2, Rows: 1},
		})
	}
	// Only the panel that's on the screen is in the tree.
	panel := &osc508.Element{
		Key: fmt.Sprintf("panel %d", tab), Role: osc508.RoleTabPanel, Label: tabs[tab],
	}
	for i, option := range options[tab] {
		panel.Children = append(panel.Children, &osc508.Element{
			Key:     option,
			Role:    osc508.RoleCheckbox,
			Label:   option,
			Checked: osc508.StateOf(checked[option]),
			Actions: []osc508.ActionName{osc508.ActionClick},
			Bounds:  &osc508.Bounds{Col: 0, Row: i + 2, Cols: len(option) + 4, Rows: 1},
		})
	}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleGroup, Label: "Notebook",
			Children: []*osc508.Element{tablist, panel},
		},
		Focus: focus,
	}
}

func draw() {
	fmt.Print("\x1b[H\x1b[J")
	for i, name := range tabs {
		text := " " + name + " "
		if i == tab {
			text = "[" + name + "]"
		}
		fmt.Printf("\x1b[1;%dH%s%s\x1b[0m", cols[i]+1, style(name), text)
	}
	fmt.Print("\r\n")
	for _, option := range options[tab] {
		mark := " "
		if checked[option] {
			mark = "x"
		}
		fmt.Printf("\r\n%s[%s] %s\x1b[0m", style(option), mark, option)
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func style(key string) string {
	if key == focus {
		return "\x1b[7m"
	}
	return ""
}

func onKey(key string) {
	onTabs := slices.Contains(tabs, focus)
	switch {
	case key == "\t":
		move(1)
	case key == "\x1b[Z": // Shift+Tab
		move(-1)
	case key == "\x1b[D" && onTabs: // Left
		show(tab - 1)
	case key == "\x1b[C" && onTabs: // Right
		show(tab + 1)
	case key == " " && !onTabs:
		checked[focus] = !checked[focus]
	}
}

func move(step int) {
	stops := append([]string{tabs[tab]}, options[tab]...)
	focus = stops[(slices.Index(stops, focus)+step+len(stops))%len(stops)]
}

func show(i int) {
	tab = (i + len(tabs)) % len(tabs)
	focus = tabs[tab]
}

func onAction(action osc508.Action) {
	if i := slices.Index(tabs, action.Key); i >= 0 {
		show(i)
	} else if slices.Contains(options[tab], action.Key) {
		focus = action.Key
		checked[focus] = !checked[focus]
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "settings",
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
