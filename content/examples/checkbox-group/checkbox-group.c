#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define OPTIONS 4

static const char *const options[OPTIONS] = {
	"Follow redirects", "Verify certificates", "Send cookies", "Use a proxy",
};

static struct osc508_client *client;
static int checked[OPTIONS] = { 1, 1 };
static int focus;

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *group, *checkbox;
	int i;

	group = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "request");
	group->label = "Request options";
	for (i = 0; i < OPTIONS; i++) {
		checkbox = osc508_add(tree, group, OSC508_ROLE_CHECKBOX, options[i]);
		checkbox->label = options[i]; /* without the brackets around the x */
		checkbox->checked = OSC508_BOOL(checked[i]);
		checkbox->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(checkbox, 0, i + 1, (int)strlen(options[i]) + 4, 1);
	}
	tree->focus = options[focus];
}

static void draw(void)
{
	int i;

	printf("\033[H\033[JRequest options\r\n");
	for (i = 0; i < OPTIONS; i++)
		printf("%s[%s] %s\033[0m\r\n", i == focus ? "\033[7m" : "",
		       checked[i] ? "x" : " ", options[i]);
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
	for (i = 0; i < OPTIONS; i++)
		if (strcmp(options[i], action->key) == 0)
			checked[i] = !checked[i];
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	settings.name = "request";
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
		if (strcmp(input, " ") == 0)
			checked[focus] = !checked[focus];
		else if (strcmp(input, "\t") == 0)
			focus = (focus + 1) % OPTIONS;
		else if (strcmp(input, "\033[Z") == 0)
			focus = (focus + OPTIONS - 1) % OPTIONS; /* Shift+Tab */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
