package main

import (
	"fmt"
	"os"
	"slices"
	"strings"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

const width = 30 // of a field

var (
	fields = []struct{ key, label string }{
		{"host", "Host"},
		{"port", "Port"},
		{"user", "User"},
		{"database", "Database"},
		{"certificate", "Certificate"},
	}
	buttons = []struct {
		key, label string
		col        int
	}{
		{"test", "Test Connection", 18},
		{"add", "Add", 38},
		{"cancel", "Cancel", 46},
	}
	tabOrder = []string{
		"host", "port", "user", "database", "certificate", "test", "add", "cancel",
	}
	hint = []string{
		"For example, /etc/db.pem. Leave it empty",
		"to connect without encryption",
	}

	client     *osc508.Client
	connection = "No connections"
	opened     bool
	focus      = "open"
	values     = map[string]string{}
	caret      int // in the field that has the focus
	status     string
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	root := &osc508.Element{Key: "root", Role: osc508.RoleGroup, Label: "Database client"}
	if opened {
		dialog := &osc508.Element{
			Key:     "dialog",
			Role:    osc508.RoleDialog,
			Label:   "Add Connection",
			Actions: []osc508.ActionName{osc508.ActionDismiss},
			Bounds:  &osc508.Bounds{Col: 2, Row: 4, Cols: 56, Rows: 11},
		}
		for i, f := range fields {
			dialog.Children = append(dialog.Children, field(f.key, f.label, 5+i))
		}
		dialog.Children = append(dialog.Children, &osc508.Element{
			Key: "hint", Role: osc508.RoleText, Label: strings.Join(hint, " "),
			Bounds: &osc508.Bounds{Col: 13, Row: 10, Cols: 43, Rows: 2},
		}, &osc508.Element{
			Key: "status", Role: osc508.RoleStatus, Value: status,
		})
		for _, b := range buttons {
			dialog.Children = append(dialog.Children, button(b.key, b.label, b.col, 13))
		}
		// Only the dialog, and not what's behind it.
		root.Children = []*osc508.Element{dialog}
	} else {
		root.Children = []*osc508.Element{
			{
				Key: "connection", Role: osc508.RoleText, Label: connection,
				Bounds: &osc508.Bounds{Cols: len(connection), Rows: 1},
			},
			button("open", "Add Connection", 0, 2),
		}
	}
	return osc508.Tree{Root: root, Focus: focus}
}

func field(key, label string, row int) *osc508.Element {
	element := &osc508.Element{
		Key: key, Role: osc508.RoleTextbox, Label: label, Value: values[key],
		Actions: []osc508.ActionName{osc508.ActionFocus},
		Bounds:  &osc508.Bounds{Col: 26, Row: row, Cols: width, Rows: 1},
	}
	if key == "certificate" {
		element.DescribedBy = []string{"hint"}
	}
	if key == focus {
		element.Selection = &osc508.Selection{Anchor: caret, Focus: caret}
	}
	return element
}

func button(key, label string, col, row int) *osc508.Element {
	return &osc508.Element{
		Key: key, Role: osc508.RoleButton, Label: label,
		Actions: []osc508.ActionName{osc508.ActionClick},
		Bounds:  &osc508.Bounds{Col: col, Row: row, Cols: len(label) + 4, Rows: 1},
	}
}

func draw() {
	fmt.Printf("\x1b[?25l\x1b[H\x1b[J%s", connection)
	drawButton("open", "Add Connection", 0, 2)
	if opened {
		drawAt(2, 4, "┌─ Add Connection "+strings.Repeat("─", 37)+"┐")
		for row := 5; row < 14; row++ {
			drawAt(2, row, "│"+strings.Repeat(" ", 54)+"│")
		}
		drawAt(2, 14, "└"+strings.Repeat("─", 54)+"┘")
		for i, f := range fields {
			text := fmt.Sprintf("%21s \x1b[4m%-*s\x1b[0m", f.label+":", width, values[f.key])
			drawAt(4, 5+i, text)
		}
		drawAt(13, 10, hint[0])
		drawAt(13, 11, hint[1])
		drawAt(26, 12, status)
		for _, b := range buttons {
			drawButton(b.key, b.label, b.col, 13)
		}
		if inField() {
			row := 5 + slices.Index(tabOrder, focus)
			drawAt(26+caret, row, "\x1b[?25h") // shows the cursor
		}
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func drawButton(key, label string, col, row int) {
	style := ""
	if key == focus {
		style = "\x1b[7m"
	}
	drawAt(col, row, fmt.Sprintf("%s[ %s ]\x1b[0m", style, label))
}

func drawAt(col, row int, text string) {
	fmt.Printf("\x1b[%d;%dH%s", row+1, col+1, text)
}

func inField() bool {
	i := slices.Index(tabOrder, focus)
	return i >= 0 && i < len(fields)
}

func moveTo(key string) {
	focus = key
	caret = len(values[key])
}

func click(key string) {
	switch key {
	case "test":
		// A real program would connect to the server.
		status = "Connection works"
		for _, key := range []string{"host", "port", "user", "database"} {
			if values[key] == "" {
				status = "Connection incomplete"
			}
		}
	case "open":
		opened = true
		clear(values)
		status = ""
		moveTo("host")
	case "add", "cancel":
		if key == "add" {
			connection = fmt.Sprintf("Connection: %s:%s", values["host"], values["port"])
		}
		opened = false
		moveTo("open") // back to the button that opened the dialog
	}
}

func edit(text string, newCaret int) {
	values[focus] = text
	caret = newCaret
	status = ""
}

func press(key string) {
	text := values[focus]
	switch {
	case opened && key == "\x1b": // Escape
		click("cancel")
	case opened && (key == "\t" || key == "\x1b[Z"): // Tab and Shift+Tab
		step := 1
		if key != "\t" {
			step = len(tabOrder) - 1
		}
		moveTo(tabOrder[(slices.Index(tabOrder, focus)+step)%len(tabOrder)])
	case !inField():
		if key == " " || key == "\r" { // Space and Enter
			click(focus)
		}
	case key == "\x1b[D": // Left
		caret = max(caret-1, 0)
	case key == "\x1b[C": // Right
		caret = min(caret+1, len(text))
	case key == "\x7f" && caret > 0: // Backspace
		edit(text[:caret-1]+text[caret:], caret-1)
	case len(key) == 1 && key >= " " && key <= "~" && len(text) < width-1:
		edit(text[:caret]+key+text[caret:], caret+1)
	}
}

func onAction(action osc508.Action) {
	switch action.Name {
	case osc508.ActionDismiss:
		click("cancel")
	case osc508.ActionFocus:
		moveTo(action.Key)
	default:
		click(action.Key)
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "database",
		OnDemand: func() { events <- func() {} }, // draws again
		OnAction: func(action osc508.Action) { events <- func() { onAction(action) } },
	})

	terminal, err := term.MakeRaw(int(os.Stdin.Fd()))
	if err != nil {
		panic(err)
	}
	defer term.Restore(int(os.Stdin.Fd()), terminal)
	fmt.Print("\x1b[?1049h") // the alternate screen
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
			input := string(buffer[:n])
			events <- func() {
				if strings.Contains(input, "\x03") { // Ctrl+C
					running = false
				} else if strings.HasPrefix(input, "\x1b") {
					press(input)
				} else {
					for _, key := range input {
						press(string(key))
					}
				}
			}
		}
	}()

	for running {
		draw()
		(<-events)()
	}
}
