#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define STYLES 3

static const char *const styles[STYLES] = {
	"Bold", "Italic", "Underline",
};

static struct osc508_client *client;
static int on[STYLES] = { 1 };
static int focus;

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *group, *element;
	int i, col = 0, width;

	group = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "formatting");
	group->label = "Formatting";
	for (i = 0; i < STYLES; i++) {
		width = (int)strlen(styles[i]) + 4;
		element = osc508_add(tree, group, OSC508_ROLE_BUTTON, styles[i]);
		element->label = styles[i]; /* without the asterisks */
		element->pressed = OSC508_BOOL(on[i]); /* also when it's false */
		element->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(element, col, 1, width, 1);
		col += width + 1;
	}
	tree->focus = styles[focus];
}

static void draw(void)
{
	int i;

	printf("\033[H\033[JFormatting\r\n");
	for (i = 0; i < STYLES; i++)
		printf("%s[%c%s%c]\033[0m ", i == focus ? "\033[7m" : "",
		       on[i] ? '*' : ' ', styles[i], on[i] ? '*' : ' ');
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
	for (i = 0; i < STYLES; i++)
		if (strcmp(styles[i], action->key) == 0)
			on[i] = !on[i];
}

int main(void)
{
	struct osc508_options config = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	config.name = "formatting";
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
			focus = (focus + 1) % STYLES;
		else if (strcmp(input, "\033[Z") == 0)
			focus = (focus + STYLES - 1) % STYLES; /* Shift+Tab */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
