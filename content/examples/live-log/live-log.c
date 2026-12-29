#include <poll.h>
#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define STEPS 4
#define GAP 3000 /* milliseconds between two steps */

static const char *const steps[STEPS] = {
	"Built in 12 seconds",
	"All 48 tests passed",
	"Uploaded 3 files",
	"Deploy finished",
};

static struct osc508_client *client;
static int done; /* how many steps are in the log */
static int is_deploying;

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	static const char *const keys[STEPS] = { "line 0", "line 1", "line 2", "line 3" };
	struct osc508_element *root, *button, *log, *line;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Website";
	button = osc508_add(tree, root, OSC508_ROLE_BUTTON, "deploy");
	button->label = "Deploy";
	button->actions = OSC508_ACTION_CLICK;
	osc508_set_bounds(button, 0, 0, 10, 1);
	/* It isn't live. Each new line is announced by itself instead. */
	log = osc508_add(tree, root, OSC508_ROLE_LOG, "log");
	log->label = "Progress";
	for (i = 0; i < done; i++) {
		line = osc508_add(tree, log, OSC508_ROLE_TEXT, keys[i]);
		line->label = steps[i];
		osc508_set_bounds(line, 0, i + 2, (int)strlen(steps[i]), 1);
	}
	tree->focus = "deploy";
}

static void draw(void)
{
	int i;

	printf("\033[H\033[J\033[7m[ Deploy ]\033[0m\r\n");
	for (i = 0; i < done; i++)
		printf("\r\n%s", steps[i]);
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

static void deploy(void)
{
	if (!is_deploying) {
		done = 0;
		is_deploying = 1;
	}
}

/* Runs when a step is done. */
static void tick(void)
{
	osc508_announce(client, steps[done], OSC508_PRIORITY_POLITE);
	done++;
	is_deploying = done < STEPS;
}

static void on_action(void *user, const struct osc508_action *action)
{
	(void)user;
	(void)action;
	deploy();
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	struct pollfd keyboard = { .fd = STDIN_FILENO, .events = POLLIN };
	char input[4096];
	ssize_t length;

	settings.name = "deploy";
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
		if (poll(&keyboard, 1, is_deploying ? GAP : -1) == 0) {
			tick();
			continue;
		}
		length = read(STDIN_FILENO, input, sizeof input - 1);
		if (length <= 0)
			break;
		if (osc508_feed(client, input, (size_t)length) == OSC508_INPUT_MESSAGE)
			continue; /* a message from the terminal */
		input[length] = '\0';
		if (input[0] == '\003')
			break; /* Ctrl+C */
		if (strcmp(input, " ") == 0 || strcmp(input, "\r") == 0)
			deploy(); /* Space and Enter */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
