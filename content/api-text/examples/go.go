package examples

import (
	"os"
	"os/exec"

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
