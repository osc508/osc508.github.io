#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

static struct osc508_client *client;
static int running;

static const char *label(void)
{
	return running ? "Stop server" : "Start server";
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *button;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Dev server";

	/* The key, "server", stays the same when the label changes. */
	button = osc508_add(tree, root, OSC508_ROLE_BUTTON, "server");
	button->label = label();
	button->actions = OSC508_ACTION_CLICK;
	osc508_set_bounds(button, 0, 0, (int)strlen(label()) + 4, 1);
	tree->focus = "server";
}

static void draw(void)
{
	printf("\033[H\033[J\033[7m[ %s ]\033[0m\033[1;3H", label());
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

static void press(void)
{
	running = !running;
}

static void on_action(void *user, const struct osc508_action *action)
{
	(void)user;
	(void)action;
	press();
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	settings.name = "server";
	settings.on_action = on_action;
	client = osc508_new(STDIN_FILENO, STDOUT_FILENO, &settings);
	if (!client || tcgetattr(STDIN_FILENO, &terminal) != 0)
		return 1;
	raw = terminal;
	cfmakeraw(&raw);
	tcsetattr(STDIN_FILENO, TCSANOW, &raw);
	fputs("\033[?1049h", stdout); /* the alternate screen */
	fflush(stdout);
	osc508_start(client);

	for (;;) {
		draw();
		length = read(STDIN_FILENO, input, sizeof input);
		if (length <= 0)
			break;
		if (osc508_feed(client, input, (size_t)length) == OSC508_INPUT_MESSAGE)
			continue; /* a message from the terminal */
		if (input[0] == '\003')
			break; /* Ctrl+C */
		if (length == 1 && (input[0] == ' ' || input[0] == '\r'))
			press(); /* Space and Enter */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
