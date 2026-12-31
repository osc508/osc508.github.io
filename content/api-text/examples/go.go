package examples

import (
	"io"
	"os"
	"os/exec"
	"unicode/utf8"

	osc508 "github.com/osc508/go"
)

func Publish(client *osc508.Client, draw func(), logError func(error)) {
	// #publish
	draw()

	if client.Wanted() {
		err := client.Publish(osc508.Tree{
			Root: &osc508.Element{
				Key: "files", Role: osc508.RoleListbox, Label: "Files",
				Children: []*osc508.Element{{
					Key: "file:main.go", Role: osc508.RoleOption,
					Label: "main.go, modified", Selected: osc508.True,
				}},
			},
			Focus: "file:main.go",
		})
		if err != nil {
			logError(err)
		}
	}
	// #end
}

func Suspend(client *osc508.Client, editor, path string) error {
	// #suspend
	client.Suspend()
	cmd := exec.Command(editor, path)
	cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
	err := cmd.Run()
	client.Resume()
	// #end
	return err
}

func Whole(tty io.Writer, app App, logError func(error)) {
	// #type.client
	client := osc508.New(tty, osc508.Options{
		Name:     "myapp",
		OnDemand: app.Redraw,
		OnAction: app.Act,
	})
	client.Start()
	defer client.Close()

	app.OnInput(func(input []byte) {
		if !client.Feed(input) {
			app.HandleKeys(input)
		}
	})
	app.AfterDraw(func() {
		if client.Wanted() {
			if err := client.Publish(app.Tree()); err != nil {
				logError(err)
			}
		}
	})
	app.Run()
	// #end
}

type App interface {
	Redraw()
	Act(osc508.Action)
	OnInput(func([]byte))
	HandleKeys([]byte)
	AfterDraw(func())
	Tree() osc508.Tree
	Run()
}

func New(app App) *osc508.Client {
	// #new
	client := osc508.New(os.Stdout, osc508.Options{
		Name:     "myapp",
		OnDemand: app.Redraw,
		OnAction: app.Act,
	})
	client.Start()
	// #end
	return client
}

func Start(client *osc508.Client, enableRawMode func()) {
	// #start
	enableRawMode()
	client.Start()
	// #end
}

func Feed(client *osc508.Client, input []byte, handleKeys func([]byte)) {
	// #feed
	if !client.Feed(input) {
		handleKeys(input)
	}
	// #end
}

func Wanted(client *osc508.Client, tree func() osc508.Tree, logError func(error)) {
	// #wanted
	if client.Wanted() {
		if err := client.Publish(tree()); err != nil {
			logError(err)
		}
	}
	// #end
}

func Clear(client *osc508.Client, drawChart func()) error {
	// #clear
	drawChart()
	err := client.Clear()
	// #end
	return err
}

func Announce(client *osc508.Client, copySelection func()) error {
	// #announce
	copySelection()
	err := client.Announce("Copied to clipboard", osc508.PriorityPolite)
	// #end
	return err
}

func Resume(client *osc508.Client, openEditor, enableRawMode, draw func()) {
	// #resume
	client.Suspend()
	openEditor()
	enableRawMode()
	client.Resume()
	draw()
	// #end
}

func Close(client *osc508.Client, disableRawMode func()) {
	// #close
	client.Close()
	disableRawMode()
	// #end
}

func Element() *osc508.Element {
	// #type.element
	file := &osc508.Element{
		Key:      "file:main.go",
		Role:     osc508.RoleOption,
		Label:    "main.go, modified",
		Selected: osc508.True,
		Pos:      212,
		Size:     5000,
		Actions:  []osc508.ActionName{osc508.ActionFocus, osc508.ActionClick},
		Bounds:   &osc508.Bounds{Col: 0, Row: 4, Cols: 80, Rows: 1},
	}
	// #end
	return file
}

func ConnectList(field, list *osc508.Element, selected string, pressedArrow bool) osc508.Tree {
	// #connect-list
	focus := field.ConnectList(list, selected, pressedArrow)
	tree := osc508.Tree{
		Root:  &osc508.Element{Role: osc508.RoleGroup, Children: []*osc508.Element{field, list}},
		Focus: focus,
	}
	// #end
	return tree
}

func SplitText(client *osc508.Client, answer string) error {
	// #split-text
	for _, part := range osc508.SplitText(answer) {
		if err := client.Announce(part, osc508.PriorityPolite); err != nil {
			return err
		}
	}
	// #end
	return nil
}

func Caret(before, after string) *osc508.Element {
	// #caret
	field := &osc508.Element{
		Key: "search", Role: osc508.RoleTextbox, Label: "Search",
		Value:     before + after,
		Selection: osc508.Caret(utf8.RuneCountInString(before)),
	}
	// #end
	return field
}
