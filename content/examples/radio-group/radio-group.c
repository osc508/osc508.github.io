#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define OPTIONS 3

static const char *const options[OPTIONS] = { "Typical", "Minimal", "Custom" };

static struct osc508_client *client;
static int checked;
static int on_button; /* or else the focus is on the checked option */
static char status[64];

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *group, *radio, *button;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Installer";
	group = osc508_add(tree, root, OSC508_ROLE_RADIOGROUP, "type");
	group->label = "Install type";
	for (i = 0; i < OPTIONS; i++) {
		radio = osc508_add(tree, group, OSC508_ROLE_RADIO, options[i]);
		radio->label = options[i]; /* without the brackets around the * */
		radio->checked = OSC508_BOOL(i == checked);
		radio->pos = i + 1;
		radio->size = OPTIONS;
		radio->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(radio, 0, i + 1, (int)strlen(options[i]) + 4, 1);
	}
	button = osc508_add(tree, root, OSC508_ROLE_BUTTON, "next");
	button->label = "Next";
	button->actions = OSC508_ACTION_CLICK;
	osc508_set_bounds(button, 0, 5, 8, 1);
	osc508_add(tree, root, OSC508_ROLE_STATUS, "status")->value = status;
	tree->focus = on_button ? "next" : options[checked];
}

static void draw(void)
{
	int i;

	printf("\033[H\033[JInstall type\r\n");
	for (i = 0; i < OPTIONS; i++)
		printf("%s(%s) %s\033[0m\r\n", i == checked && !on_button ? "\033[7m" : "",
		       i == checked ? "*" : " ", options[i]);
	printf("\r\n%s[ Next ]\033[0m\r\n\r\n%s", on_button ? "\033[7m" : "", status);
	printf("\033[%d;2H", on_button ? 6 : checked + 2); /* the hidden cursor follows the focus */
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

static void check(int i)
{
	checked = i;
	on_button = 0;
	*status = '\0';
}

static void next(void)
{
	/* A real program would go to the next step. */
	snprintf(status, sizeof status, "Chosen: %s", options[checked]);
}

/* Space does nothing on an option, because the one with the focus is always checked. */
static void press(const char *key)
{
	if (strcmp(key, "\t") == 0 || strcmp(key, "\033[Z") == 0) { /* Tab and Shift+Tab */
		on_button = !on_button;
	} else if (on_button) {
		if (strcmp(key, " ") == 0 || strcmp(key, "\r") == 0) /* Space and Enter */
			next();
	} else if (strcmp(key, "\033[A") == 0 || strcmp(key, "\033[D") == 0) { /* Up and Left */
		check((checked + OPTIONS - 1) % OPTIONS);
	} else if (strcmp(key, "\033[B") == 0 || strcmp(key, "\033[C") == 0) { /* Down and Right */
		check((checked + 1) % OPTIONS);
	}
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i;

	(void)user;
	if (strcmp(action->key, "next") == 0)
		next();
	for (i = 0; i < OPTIONS; i++)
		if (strcmp(options[i], action->key) == 0)
			check(i);
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	settings.name = "installer";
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
		press(input);
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
