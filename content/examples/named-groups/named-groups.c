#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

static const char *const containers[2] = { "Website", "Backend" };
static const char *const keys[4] = {
	"website stop", "website pause", "backend stop", "backend pause",
};

static struct osc508_client *client;
static int is_halted[4]; /* whether each button's container is stopped, or paused */
static int focus;

/* What's on the button. */
static const char *text(int i)
{
	if (i % 2 == 0)
		return is_halted[i] ? "Start" : "Stop";
	return is_halted[i] ? "Resume" : "Pause";
}

static void add_button(struct osc508_tree *tree, struct osc508_element *group, int i)
{
	static const char *const names[2] = { "website", "backend" };
	static char labels[4][32];
	struct osc508_element *button;

	/* Not every screen reader says which group the button is in. */
	snprintf(labels[i], sizeof labels[i], "%s %s", text(i), names[i / 2]);
	button = osc508_add(tree, group, OSC508_ROLE_BUTTON, keys[i]);
	button->label = labels[i];
	button->actions = OSC508_ACTION_CLICK;
	osc508_set_bounds(button, i % 2 * 12 + 2, i / 2 * 3 + 1, (int)strlen(text(i)) + 4, 1);
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *group;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Containers";
	for (i = 0; i < 2; i++) {
		group = osc508_add(tree, root, OSC508_ROLE_GROUP, containers[i]);
		group->label = containers[i]; /* the panel's title, without its border */
		osc508_set_bounds(group, 0, i * 3, 27, 3);
		add_button(tree, group, i * 2);
		add_button(tree, group, i * 2 + 1);
	}
	tree->focus = keys[focus];
}

static void draw(void)
{
	int i;

	printf("\033[H\033[J");
	for (i = 0; i < 2; i++) {
		printf("┌─ %s ───────────────┐\r\n", containers[i]);
		printf("│                         │\r\n");
		printf("└─────────────────────────┘\r\n");
	}
	for (i = 0; i < 4; i++)
		printf("\033[%d;%dH%s[ %s ]\033[0m", i / 2 * 3 + 2, i % 2 * 12 + 3,
		       i == focus ? "\033[7m" : "", text(i));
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
	for (i = 0; i < 4; i++)
		if (strcmp(keys[i], action->key) == 0)
			is_halted[i] = !is_halted[i];
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	settings.name = "containers";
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
			is_halted[focus] = !is_halted[focus]; /* Space and Enter */
		else if (strcmp(input, "\t") == 0)
			focus = (focus + 1) % 4;
		else if (strcmp(input, "\033[Z") == 0)
			focus = (focus + 3) % 4; /* Shift+Tab */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
