#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define SETTINGS 3
#define WIDTH 23

static const char *const settings[SETTINGS] = {
	"Line numbers", "Word wrap", "Autosave",
};

static struct osc508_client *client;
static int on[SETTINGS] = { 1 };
static int focus;

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *group, *element;
	int i;

	group = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "settings");
	group->label = "Settings";
	for (i = 0; i < SETTINGS; i++) {
		element = osc508_add(tree, group, OSC508_ROLE_SWITCH, settings[i]);
		element->label = settings[i]; /* without "On" or "Off" */
		element->checked = OSC508_BOOL(on[i]);
		element->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(element, 0, i + 1, WIDTH, 1);
	}
	tree->focus = settings[focus];
}

static void draw(void)
{
	int i;

	printf("\033[H\033[JSettings\r\n");
	for (i = 0; i < SETTINGS; i++)
		printf("%s%-14s%s\033[0m\r\n", i == focus ? "\033[7m" : "",
		       settings[i], on[i] ? "(  O) On " : "(O  ) Off");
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
	int i;

	(void)user;
	for (i = 0; i < SETTINGS; i++)
		if (strcmp(settings[i], action->key) == 0)
			on[i] = !on[i];
}

int main(void)
{
	struct osc508_options config = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	config.name = "settings";
	config.on_action = on_action;
	client = osc508_new(STDIN_FILENO, STDOUT_FILENO, &config);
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
			on[focus] = !on[focus];
		else if (strcmp(input, "\t") == 0)
			focus = (focus + 1) % SETTINGS;
		else if (strcmp(input, "\033[Z") == 0)
			focus = (focus + SETTINGS - 1) % SETTINGS; /* Shift+Tab */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
