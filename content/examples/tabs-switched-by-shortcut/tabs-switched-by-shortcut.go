package main

import (
	"fmt"
	"os"
	"slices"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var (
	tabs  = []string{"Local branches", "Remotes", "Tags"}
	cols  = []int{0, 17, 27} // where each tab starts on the screen
	items = [][]string{
		{"main", "login-redirect", "dark-mode"},
		{"origin", "upstream"},
		{"v1.0.0", "v1.1.0", "v2.0.0"},
	}
)

var (
	client  *osc508.Client
	tab     int
	current [3]int // the item that the user is on in each tab
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	tablist := &osc508.Element{Key: "tabs", Role: osc508.RoleTabList, Label: "Branches"}
	for i, name := range tabs {
		tablist.Children = append(tablist.Children, &osc508.Element{
			Key:      tabKey(i),
			Role:     osc508.RoleTab,
			Label:    name,
			Selected: osc508.StateOf(i == tab),
			Pos:      i + 1,
			Size:     len(tabs),
			Actions:  []osc508.ActionName{osc508.ActionClick},
			Bounds:   &osc508.Bounds{Col: cols[i], Row: 0, Cols: len(name) + 2, Rows: 1},
		})
	}
	// The list has the tab's name, because the focus never goes to the tab.
	listbox := &osc508.Element{Key: tabs[tab], Role: osc508.RoleListbox, Label: tabs[tab]}
	for i, item := range items[tab] {
		listbox.Children = append(listbox.Children, &osc508.Element{
			Key:      item,
			Role:     osc508.RoleOption,
			Label:    item,
			Selected: osc508.StateOf(i == current[tab]),
			Pos:      i + 1,
			Size:     len(items[tab]),
			Actions:  []osc508.ActionName{osc508.ActionClick},
			Bounds:   &osc508.Bounds{Col: 0, Row: i + 2, Cols: len(item) + 2, Rows: 1},
		})
	}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleGroup, Label: "Repository",
			Children: []*osc508.Element{tablist, listbox},
		},
		Focus: items[tab][current[tab]],
	}
}

func tabKey(i int) string {
	return fmt.Sprintf("tab %d", i)
}

func draw() {
	fmt.Print("\x1b[H\x1b[J")
	for i, name := range tabs {
		style := ""
		if i == tab {
			style = "\x1b[7m"
		}
		fmt.Printf("\x1b[1;%dH%s %s \x1b[0m", cols[i]+1, style, name)
	}
	fmt.Print("\r\n")
	for i, item := range items[tab] {
		marker := " "
		if i == current[tab] {
			marker = ">"
		}
		fmt.Printf("\r\n%s %s", marker, item)
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func onKey(key string) {
	switch key {
	case "[":
		tab = (tab + len(tabs) - 1) % len(tabs)
	case "]":
		tab = (tab + 1) % len(tabs)
	case "\x1b[A": // Up
		current[tab] = max(current[tab]-1, 0)
	case "\x1b[B": // Down
		current[tab] = min(current[tab]+1, len(items[tab])-1)
	}
}

func onAction(action osc508.Action) {
	for i := range tabs {
		if action.Key == tabKey(i) {
			tab = i
			return
		}
	}
	if i := slices.Index(items[tab], action.Key); i >= 0 {
		current[tab] = i
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "branches",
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
