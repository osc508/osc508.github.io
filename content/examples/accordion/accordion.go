package main

import (
	"fmt"
	"os"
	"slices"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var sections = []struct {
	name     string
	settings []string
}{
	{"Appearance", []string{"Dark theme", "Compact rows"}},
	{"Editor", []string{"Word wrap", "Line numbers"}},
	{"Privacy", []string{"Crash reports", "Usage statistics"}},
}

var (
	client *osc508.Client
	focus  = "Appearance"

	// The settings that are on, and the sections that are open.
	on = map[string]bool{"Word wrap": true}
)

// What's on the screen: the headings, and the settings in open sections.
func rows() []string {
	var shown []string
	for _, section := range sections {
		shown = append(shown, section.name)
		if on[section.name] {
			shown = append(shown, section.settings...)
		}
	}
	return shown
}

func isSection(row string) bool {
	for _, section := range sections {
		if section.name == row {
			return true
		}
	}
	return false
}

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	root := &osc508.Element{Key: "root", Role: osc508.RoleGroup, Label: "Settings"}
	for _, section := range sections {
		button := &osc508.Element{
			Key:      section.name,
			Role:     osc508.RoleButton,
			Label:    section.name, // without the arrow in front of it
			Expanded: osc508.False,
			Actions:  []osc508.ActionName{osc508.ActionClick, osc508.ActionExpand},
			Bounds:   bounds(section.name, 0, len(section.name)+2),
		}
		root.Children = append(root.Children, &osc508.Element{
			Key: section.name + " heading", Role: osc508.RoleHeading, Level: 1,
			Children: []*osc508.Element{button},
		})
		if !on[section.name] {
			continue
		}
		panel := &osc508.Element{
			Key: section.name + " settings", Role: osc508.RoleRegion, Label: section.name,
		}
		button.Expanded = osc508.True
		button.Controls = []string{panel.Key}
		button.Actions = []osc508.ActionName{osc508.ActionClick, osc508.ActionCollapse}
		for _, setting := range section.settings {
			panel.Children = append(panel.Children, &osc508.Element{
				Key: setting, Role: osc508.RoleCheckbox, Label: setting,
				Checked: osc508.StateOf(on[setting]),
				Actions: []osc508.ActionName{osc508.ActionClick},
				Bounds:  bounds(setting, 2, len(setting)+4),
			})
		}
		root.Children = append(root.Children, panel)
	}
	return osc508.Tree{Root: root, Focus: focus}
}

// Where a heading or a setting is on the screen.
func bounds(key string, col, width int) *osc508.Bounds {
	return &osc508.Bounds{Col: col, Row: slices.Index(rows(), key) + 1, Cols: width, Rows: 1}
}

func draw() {
	fmt.Print("\x1b[H\x1b[JSettings\r\n")
	for _, row := range rows() {
		indent, mark, style := "", "▸", ""
		switch {
		case isSection(row) && on[row]:
			mark = "▾"
		case !isSection(row) && on[row]:
			indent, mark = "  ", "[x]"
		case !isSection(row):
			indent, mark = "  ", "[ ]"
		}
		if row == focus {
			style = "\x1b[7m"
		}
		fmt.Printf("%s%s%s %s\x1b[0m\r\n", indent, style, mark, row)
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func move(step int) {
	shown := rows()
	focus = shown[(slices.Index(shown, focus)+step+len(shown))%len(shown)]
}

func onKey(key string) {
	switch {
	case key == " " || (key == "\r" && isSection(focus)): // Space and Enter
		on[focus] = !on[focus]
	case key == "\t":
		move(1)
	case key == "\x1b[Z": // Shift+Tab
		move(-1)
	}
}

func onAction(action osc508.Action) {
	focus = action.Key
	if action.Name == osc508.ActionClick {
		on[focus] = !on[focus]
	} else {
		on[focus] = action.Name == osc508.ActionExpand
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
