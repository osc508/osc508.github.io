package main

import (
	"fmt"
	"os"
	"slices"
	"strings"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

type menu struct {
	label string
	items []string
}

var menus = []menu{
	{"File", []string{"Open", "Rename", "Delete"}},
	{"Edit", []string{"Cut", "Copy", "Paste"}},
	{"View", []string{"Hidden Files", "Sort By Name", "Sort By Size"}},
}

var (
	client      *osc508.Client
	current     int  // the number of the current menu
	item        = -1 // the current one in the open menu, or -1 when it's closed
	hiddenFiles bool
	sort        = "Sort By Name"
	status      string
)

// Items that turn on and off have a role of their own, and so do items that
// belong together, where only one is on at a time.
func roleOf(label string) osc508.Role {
	if label == "Hidden Files" {
		return osc508.RoleMenuItemCheckbox
	}
	if strings.HasPrefix(label, "Sort") {
		return osc508.RoleMenuItemRadio
	}
	return osc508.RoleMenuItem
}

func isChecked(label string) bool {
	if label == "Hidden Files" {
		return hiddenFiles
	}
	return label == sort
}

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	bar := &osc508.Element{Key: "menubar", Role: osc508.RoleMenuBar, Label: "Main menu"}
	for i, m := range menus {
		isOpen := i == current && item >= 0
		title := &osc508.Element{
			Key:      m.label,
			Role:     osc508.RoleMenuItem,
			Label:    m.label,
			Expanded: osc508.StateOf(isOpen),
			Pos:      i + 1,
			Size:     len(menus),
			Actions:  []osc508.ActionName{osc508.ActionClick},
			Bounds:   &osc508.Bounds{Col: i * 6, Row: 0, Cols: 6, Rows: 1},
		}
		if isOpen {
			title.Controls = []string{m.label + " menu"}
		}
		bar.Children = append(bar.Children, title)
	}
	children := []*osc508.Element{bar}
	focus := menus[current].label
	if item >= 0 {
		children = append(children, describeMenu())
		focus = menus[current].items[item]
	}
	children = append(children, &osc508.Element{Key: "status", Role: osc508.RoleStatus, Value: status})
	return osc508.Tree{
		Root:  &osc508.Element{Key: "root", Role: osc508.RoleGroup, Label: "File manager", Children: children},
		Focus: focus,
	}
}

func describeMenu() *osc508.Element {
	open := menus[current]
	element := &osc508.Element{
		Key:     open.label + " menu",
		Role:    osc508.RoleMenu,
		Label:   open.label,
		Actions: []osc508.ActionName{osc508.ActionDismiss},
		Bounds:  &osc508.Bounds{Col: current * 6, Row: 1, Cols: 20, Rows: len(open.items) + 2},
	}
	for i, label := range open.items {
		described := &osc508.Element{
			Key:     label,
			Role:    roleOf(label),
			Label:   label,
			Pos:     i + 1,
			Size:    len(open.items),
			Actions: []osc508.ActionName{osc508.ActionClick},
			Bounds:  &osc508.Bounds{Col: current*6 + 1, Row: i + 2, Cols: 18, Rows: 1},
		}
		if described.Role != osc508.RoleMenuItem {
			described.Checked = osc508.StateOf(isChecked(label))
		}
		element.Children = append(element.Children, described)
	}
	return element
}

func draw() {
	fmt.Print("\x1b[H\x1b[J")
	for i, m := range menus {
		fmt.Print(highlight(" "+m.label+" ", i == current))
	}
	drawAt(0, 7, status)
	col := current * 6
	if item >= 0 {
		items := menus[current].items
		drawAt(col, 1, "┌"+strings.Repeat("─", 18)+"┐")
		for i, label := range items {
			mark := " "
			if isChecked(label) {
				mark = "*"
			}
			text := fmt.Sprintf(" %s %-15s", mark, label)
			drawAt(col, i+2, "│"+highlight(text, i == item)+"│")
		}
		drawAt(col, len(items)+2, "└"+strings.Repeat("─", 18)+"┘")
	}
	// Leaves the terminal's own cursor on the current item, although it's hidden.
	if item >= 0 {
		drawAt(col+1, item+2, "")
	} else {
		drawAt(col+1, 0, "")
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func highlight(text string, isCurrent bool) string {
	if isCurrent {
		return "\x1b[7m" + text + "\x1b[0m"
	}
	return text
}

func drawAt(col, row int, text string) {
	fmt.Printf("\x1b[%d;%dH%s", row+1, col+1, text)
}

// Up and down. In a closed menu, down opens it on the first item and up on the last.
func moveItem(step int) {
	length := len(menus[current].items)
	if item >= 0 {
		item = (item + step + length) % length
	} else if step > 0 {
		item = 0
	} else {
		item = length - 1
	}
	status = ""
}

// Left and right. An open menu closes, and the one beside it opens.
func moveMenu(step int) {
	current = (current + step + len(menus)) % len(menus)
	if item >= 0 {
		item = 0
	}
}

func choose() {
	label := menus[current].items[item]
	item = -1 // closes the menu
	switch roleOf(label) {
	case osc508.RoleMenuItem:
		status = label + " chosen"
		return
	case osc508.RoleMenuItemCheckbox:
		hiddenFiles = !hiddenFiles
	case osc508.RoleMenuItemRadio:
		sort = label
	}
	if isChecked(label) {
		status = label + " on"
	} else {
		status = label + " off"
	}
}

func onKey(key string) {
	switch key {
	case "\x1b[A": // Up
		moveItem(-1)
	case "\x1b[B": // Down
		moveItem(1)
	case "\x1b[C": // Right
		moveMenu(1)
	case "\x1b[D": // Left
		moveMenu(-1)
	case "\x1b": // Escape
		item = -1
	case "\r", " ": // Enter and Space
		if item < 0 {
			moveItem(1)
		} else {
			choose()
		}
	}
}

func onAction(action osc508.Action) {
	index := slices.IndexFunc(menus, func(m menu) bool { return m.label == action.Key })
	if action.Name == osc508.ActionDismiss {
		item = -1
	} else if index >= 0 {
		isOpen := item >= 0 && index == current
		current = index
		item = 0
		if isOpen {
			item = -1
		}
	} else {
		item = slices.Index(menus[current].items, action.Key)
		choose()
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "files",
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
