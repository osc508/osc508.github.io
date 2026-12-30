package main

import (
	"fmt"
	"os"
	"slices"
	"strings"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

const (
	left  = 22 // where the fields start
	width = 30 // of a field
)

type field struct {
	key     string
	row     int
	value   string
	error   string
	invalid bool
}

var (
	client   *osc508.Client
	server   = &field{key: "server", row: 0, error: "Enter a server"}
	password = &field{key: "password", row: 2, error: "Enter a password"}
	proxy    = &field{key: "proxy", row: 4, error: "Enter a proxy server"}
	fields   = []*field{server, password, proxy}
	focus    = "server"
	caret    int // in the field with the focus
	useProxy bool
	status   string
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	serverField := textField(server)
	serverField.Label = "Server"
	serverField.Required = true

	passwordField := textField(password)
	passwordField.Label = "Password"
	passwordField.Required = true
	passwordField.Secret = true

	checkbox := &osc508.Element{
		Key: "use-proxy", Role: osc508.RoleCheckbox, Label: "Proxy server",
		Checked: osc508.StateOf(useProxy),
		Actions: []osc508.ActionName{osc508.ActionClick},
		Bounds:  &osc508.Bounds{Col: 0, Row: proxy.row, Cols: 16, Rows: 1},
	}
	proxyField := textField(proxy)
	proxyField.LabelledBy = []string{"use-proxy"}
	proxyField.Disabled = !useProxy

	button := &osc508.Element{
		Key: "connect", Role: osc508.RoleButton, Label: "Connect",
		Actions: []osc508.ActionName{osc508.ActionClick},
		Bounds:  &osc508.Bounds{Col: left, Row: 6, Cols: 11, Rows: 1},
	}
	result := &osc508.Element{Key: "status", Role: osc508.RoleStatus, Value: status}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleGroup, Label: "New connection",
			Children: []*osc508.Element{
				serverField, passwordField, checkbox, proxyField, button, result,
			},
		},
		Focus: focus,
	}
}

func textField(f *field) *osc508.Element {
	element := &osc508.Element{
		Key: f.key, Role: osc508.RoleTextbox, Invalid: f.invalid,
		Bounds: &osc508.Bounds{Col: left, Row: f.row, Cols: width, Rows: 1},
	}
	if f.invalid {
		element.Description = f.error
	}
	if enabled(f.key) {
		element.Actions = []osc508.ActionName{osc508.ActionFocus}
	}
	if f == password {
		return element // a password never leaves the program
	}
	element.Value = f.value
	if f.key == focus {
		element.Selection = &osc508.Selection{Anchor: caret, Focus: caret}
	}
	return element
}

func draw() {
	fmt.Print("\x1b[?25l\x1b[H\x1b[J")
	drawAt(0, server.row, "Server (required):")
	drawAt(0, password.row, "Password (required):")
	box := "[ ] Proxy server"
	if useProxy {
		box = "[x] Proxy server"
	}
	drawAt(0, proxy.row, highlight("use-proxy")+box+"\x1b[0m")
	for _, f := range fields {
		text := f.value
		if f == password {
			text = strings.Repeat("*", len(text))
		}
		style := "\x1b[4m"
		if !enabled(f.key) {
			style = "\x1b[2;4m"
		}
		drawAt(left, f.row, fmt.Sprintf("%s%-*s\x1b[0m", style, width, text))
		if f.invalid {
			drawAt(left, f.row+1, f.error)
		}
	}
	drawAt(left, 6, highlight("connect")+"[ Connect ]\x1b[0m")
	drawAt(left, 8, status)
	if f := focused(); f != nil {
		drawAt(left+caret, f.row, "\x1b[?25h") // shows the cursor
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func drawAt(col, row int, text string) {
	fmt.Printf("\x1b[%d;%dH%s", row+1, col+1, text)
}

func highlight(key string) string {
	if key == focus {
		return "\x1b[7m"
	}
	return ""
}

func enabled(key string) bool {
	return key != "proxy" || useProxy
}

// The field with the focus, or nil if it's on the check box or the button.
func focused() *field {
	for _, f := range fields {
		if f.key == focus {
			return f
		}
	}
	return nil
}

func moveTo(key string) {
	focus = key
	caret = 0
	if f := focused(); f != nil {
		caret = len(f.value)
	}
}

// Moves to the next or the previous control, and skips a disabled one.
func move(step int) {
	keys := []string{"server", "password", "use-proxy", "proxy", "connect"}
	keys = slices.DeleteFunc(keys, func(key string) bool { return !enabled(key) })
	moveTo(keys[(slices.Index(keys, focus)+step+len(keys))%len(keys)])
}

func edit(f *field, text string, newCaret int) {
	if len(text) >= width {
		return
	}
	f.value = text
	f.invalid = false
	caret = newCaret
	status = ""
}

// Presses the check box or the button.
func click(key string) {
	if key == "connect" {
		connect()
		return
	}
	useProxy = !useProxy
	proxy.invalid = false
	status = ""
}

func connect() {
	var invalid []*field
	for _, f := range fields {
		f.invalid = enabled(f.key) && f.value == ""
		if f.invalid {
			invalid = append(invalid, f)
		}
	}
	if len(invalid) > 0 {
		status = fmt.Sprintf("Not connected: %d to fix", len(invalid))
		moveTo(invalid[0].key)
		return
	}
	// A real program would connect to the server.
	status = "Connected to " + server.value
}

func press(key string) {
	f := focused()
	switch {
	case key == "\t":
		move(1)
	case key == "\x1b[Z": // Shift+Tab
		move(-1)
	case f == nil:
		if key == " " || key == "\r" { // Space and Enter
			click(focus)
		}
	case key == "\r": // Enter
		connect()
	default:
		typeIn(f, key)
	}
}

// Handles a key in a field.
func typeIn(f *field, key string) {
	switch {
	case key == "\x1b[D": // Left
		caret = max(caret-1, 0)
	case key == "\x1b[C": // Right
		caret = min(caret+1, len(f.value))
	case key == "\x7f" && caret > 0: // Backspace
		edit(f, f.value[:caret-1]+f.value[caret:], caret-1)
	case len(key) == 1 && key >= " " && key <= "~":
		edit(f, f.value[:caret]+key+f.value[caret:], caret+1)
	}
}

func onAction(action osc508.Action) {
	moveTo(action.Key)
	if action.Name == osc508.ActionClick {
		click(action.Key)
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "connect",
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
