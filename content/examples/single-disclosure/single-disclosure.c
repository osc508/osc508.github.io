#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define LINES 2

static const char *const output[LINES] = {
	"24 tests passed", "1 test failed: login redirect",
};

static struct osc508_client *client;
static int is_open;

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *call, *group, *line;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Coding agent";
	call = osc508_add(tree, root, OSC508_ROLE_BUTTON, "call");
	call->label = "Ran npm test"; /* without the arrow in front of it */
	call->expanded = OSC508_BOOL(is_open);
	call->actions = OSC508_ACTION_CLICK;
	call->actions |= is_open ? OSC508_ACTION_COLLAPSE : OSC508_ACTION_EXPAND;
	osc508_set_bounds(call, 0, 0, 14, 1);
	if (is_open) {
		call->controls[0] = "output";
		group = osc508_add(tree, root, OSC508_ROLE_GROUP, "output");
		group->label = "Output";
		for (i = 0; i < LINES; i++) {
			line = osc508_add(tree, group, OSC508_ROLE_TEXT, output[i]);
			line->label = output[i];
			osc508_set_bounds(line, 2, i + 1, (int)strlen(output[i]), 1);
		}
	}
	tree->focus = "call";
}

static void draw(void)
{
	int i;

	printf("\033[H\033[J\033[7m%s Ran npm test\033[0m\r\n", is_open ? "▾" : "▸");
	for (i = 0; is_open && i < LINES; i++)
		printf("  %s\r\n", output[i]);
	fflush(stdout);

	if (osc508_wanted(client)) {
		struct osc508_tree *tree = osc508_tree_new();
		if (tree) {
			describe(tree);
			osc508_publish(client, tree);
			osc508_tree_free(tree);
		}
	}
}

static void on_action(void *user, const struct osc508_action *action)
{
	(void)user;
	if (action->name == OSC508_ACTION_CLICK)
		is_open = !is_open;
	else
		is_open = action->name == OSC508_ACTION_EXPAND;
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	settings.name = "agent";
	settings.on_action = on_action;
	client = osc508_new(STDIN_FILENO, STDOUT_FILENO, &settings);
	if (!client || tcgetattr(STDIN_FILENO, &terminal) != 0)
		return 1;
	raw = terminal;
	cfmakeraw(&raw);
	tcsetattr(STDIN_FILENO, TCSANOW, &raw);
	fputs("\033[?1049h\033[?25l", stdout); /* the alternate screen, without a cursor */
	fflush(stdout);
	osc508_start(client);

	for (;;) {
		draw();
		length = read(STDIN_FILENO, input, sizeof input - 1);
		if (length <= 0)
			break;
		if (osc508_feed(client, input, (size_t)length) == OSC508_INPUT_MESSAGE)
			continue; /* a message from the terminal */
		input[length] = '\0';
		if (input[0] == '\003')
			break; /* Ctrl+C */
		if (strcmp(input, " ") == 0 || strcmp(input, "\r") == 0)
			is_open = !is_open; /* Space and Enter */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
