package main

import (
	"fmt"
	"os"
	"strings"
	"time"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

const reply = `The test fails because the session expires too soon. It
lasts for 30 minutes, and the test moves the clock ahead
by an hour. I made the session last for two hours.`

const gap = 100 * time.Millisecond // between two pieces of the reply

var (
	client   *osc508.Client
	text     string // what the user is typing
	question string // what they sent
	length   int    // how much of the reply has arrived
	status   string
)

// Everything that changes the program runs here, one at a time.
var events = make(chan func(), 64)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	// It isn't live, because the reply changes all the time.
	log := &osc508.Element{Key: "log", Role: osc508.RoleLog, Label: "Conversation"}
	if question != "" {
		log.Children = append(log.Children, &osc508.Element{
			Key: "question", Role: osc508.RoleText, Label: question,
			Bounds: &osc508.Bounds{Col: 2, Row: 0, Cols: len(question), Rows: 1},
		})
	}
	if length > 0 {
		log.Children = append(log.Children, &osc508.Element{
			Key: "reply", Role: osc508.RoleText,
			Label:  strings.ReplaceAll(reply[:length], "\n", " "),
			Bounds: &osc508.Bounds{Col: 0, Row: 2, Cols: 56, Rows: 3},
		})
	}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleGroup, Label: "Assistant",
			Children: []*osc508.Element{
				log,
				{Key: "status", Role: osc508.RoleStatus, Value: status},
				{
					Key: "message", Role: osc508.RoleTextbox, Label: "Message", Value: text,
					Selection: &osc508.Selection{Anchor: len(text), Focus: len(text)},
					Bounds:    &osc508.Bounds{Col: 2, Row: 8, Cols: 54, Rows: 1},
				},
			},
		},
		Focus: "message",
	}
}

func draw() {
	fmt.Print("\x1b[H\x1b[J")
	if question != "" {
		fmt.Printf("> %s", question)
	}
	arrived := strings.ReplaceAll(reply[:length], "\n", "\r\n")
	fmt.Printf("\x1b[3H%s\x1b[7H%s\x1b[9H> %s", arrived, status, text)
	if client.Wanted() {
		client.Publish(describe())
	}
}

func press(key rune) {
	switch {
	case key == '\r': // Enter
		send()
	case key == '\x7f': // Backspace
		text = text[:max(len(text)-1, 0)]
	case key >= ' ' && key <= '~' && len(text) < 50:
		text += string(key)
	}
}

func send() {
	if text == "" || status == "Working" {
		return
	}
	question, text = text, ""
	length = 0
	status = "Working"
	time.AfterFunc(gap, func() { events <- tick })
}

// Runs when a piece of the reply arrives.
func tick() {
	length = min(length+6, len(reply))
	if length == len(reply) {
		status = "Reply finished"
	} else {
		time.AfterFunc(gap, func() { events <- tick })
	}
}

func onInput(input string) {
	if strings.HasPrefix(input, "\x1b") {
		return // an arrow key
	}
	for _, key := range input {
		press(key)
	}
}

func main() {
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "assistant",
		OnDemand: func() { events <- func() {} }, // draws again
	})

	terminal, err := term.MakeRaw(int(os.Stdin.Fd()))
	if err != nil {
		panic(err)
	}
	defer term.Restore(int(os.Stdin.Fd()), terminal)
	fmt.Print("\x1b[?1049h") // the alternate screen
	defer fmt.Print("\x1b[?1049l")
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
			if input == "\x03" { // Ctrl+C
				events <- func() { running = false }
			} else {
				events <- func() { onInput(input) }
			}
		}
	}()

	for running {
		draw()
		(<-events)()
	}
}
