package main

import (
	"fmt"
	"os"
	"slices"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var (
	client  *osc508.Client
	buttons = []string{"Done", "Move up", "Move down"}
	tasks   = []string{"Water the plants", "Call Sam", "Book a train"}
	done    = map[string]bool{"Call Sam": true}

	task      int // the current one in the list
	button    int // the one in the toolbar that Tab goes to
	inToolbar bool
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	toolbar := &osc508.Element{Key: "toolbar", Role: osc508.RoleToolbar, Label: "Task"}
	col := 0
	for _, label := range buttons {
		element := &osc508.Element{
			Key: label, Role: osc508.RoleButton, Label: label,
			Disabled: !isEnabled(label),
			Bounds:   &osc508.Bounds{Col: col, Row: 0, Cols: len(label) + 4, Rows: 1},
		}
		if label == "Done" {
			element.Pressed = osc508.StateOf(done[tasks[task]])
		}
		if isEnabled(label) {
			element.Actions = []osc508.ActionName{osc508.ActionClick}
		}
		toolbar.Children = append(toolbar.Children, element)
		col += len(label) + 5
	}
	list := &osc508.Element{Key: "tasks", Role: osc508.RoleListbox, Label: "Tasks"}
	for i, label := range tasks {
		list.Children = append(list.Children, &osc508.Element{
			Key: label, Role: osc508.RoleOption, Label: label,
			Selected: osc508.StateOf(i == task),
			Checked:  osc508.StateOf(done[label]),
			Pos:      i + 1,
			Size:     len(tasks),
			Actions:  []osc508.ActionName{osc508.ActionClick},
			Bounds:   &osc508.Bounds{Col: 0, Row: i + 2, Cols: len(label) + 6, Rows: 1},
		})
	}
	tree := osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleGroup, Label: "To do",
			Children: []*osc508.Element{toolbar, list},
		},
		Focus: tasks[task],
	}
	if inToolbar {
		tree.Focus = buttons[button]
	}
	return tree
}

func draw() {
	fmt.Print("\x1b[H\x1b[J")
	for i, label := range buttons {
		style, mark := "", " "
		if !isEnabled(label) {
			style = "\x1b[2m"
		}
		if inToolbar && i == button {
			style += "\x1b[7m"
		}
		if label == "Done" && done[tasks[task]] {
			mark = "*"
		}
		fmt.Printf("%s[%s%s%s]\x1b[0m ", style, mark, label, mark)
	}
	fmt.Print("\r\n\r\n")
	for i, label := range tasks {
		style, marker, mark := "", " ", " "
		if i == task {
			marker = ">"
			if !inToolbar {
				style = "\x1b[7m"
			}
		}
		if done[label] {
			mark = "x"
		}
		fmt.Printf("%s%s [%s] %s\x1b[0m\r\n", style, marker, mark, label)
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

// The first task can't move up, and the last one can't move down.
func isEnabled(label string) bool {
	switch label {
	case "Move up":
		return task > 0
	case "Move down":
		return task < len(tasks)-1
	}
	return true
}

func press(label string) {
	if !isEnabled(label) {
		return
	}
	name := tasks[task]
	if label == "Done" {
		done[name] = !done[name]
		return
	}
	step := 1
	if label == "Move up" {
		step = -1
	}
	tasks[task], tasks[task+step] = tasks[task+step], name
	task += step
	// The focus is still on the button, so nothing else says where the task went.
	client.Announce(fmt.Sprintf("%s, %d of %d", name, task+1, len(tasks)), osc508.PriorityPolite)
}

func onKey(key string) {
	if key == "\t" || key == "\x1b[Z" { // Tab and Shift+Tab
		inToolbar = !inToolbar
		return
	}
	if !inToolbar {
		switch key {
		case "\x1b[A": // Up
			task = max(task-1, 0)
		case "\x1b[B": // Down
			task = min(task+1, len(tasks)-1)
		}
		return
	}
	switch key {
	case " ", "\r":
		press(buttons[button])
	case "\x1b[D": // Left
		button = max(button-1, 0)
	case "\x1b[C": // Right
		button = min(button+1, len(buttons)-1)
	case "\x1b[H", "\x1b[1~": // Home
		button = 0
	case "\x1b[F", "\x1b[4~": // End
		button = len(buttons) - 1
	}
}

func onAction(action osc508.Action) {
	if i := slices.Index(tasks, action.Key); i >= 0 {
		task, inToolbar = i, false
	} else {
		press(action.Key)
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "tasks",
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
