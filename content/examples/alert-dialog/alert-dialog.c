#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

static struct osc508_client *client;
static int commands = 42;
static int opened;
static const char *focus = "open";

static void add_text(struct osc508_tree *tree, struct osc508_element *parent,
		     const char *key, const char *label, int col, int row)
{
	struct osc508_element *text;

	text = osc508_add(tree, parent, OSC508_ROLE_TEXT, key);
	text->label = label;
	osc508_set_bounds(text, col, row, (int)strlen(label), 1);
}

static void add_button(struct osc508_tree *tree, struct osc508_element *parent,
		       const char *key, const char *label, int col, int row)
{
	struct osc508_element *button;

	button = osc508_add(tree, parent, OSC508_ROLE_BUTTON, key);
	button->label = label;
	button->actions = OSC508_ACTION_CLICK;
	osc508_set_bounds(button, col, row, (int)strlen(label) + 4, 1);
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	static char count[32];
	struct osc508_element *root, *dialog;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "History";

	if (opened) {
		/* Only the dialog, and not what's behind it. */
		dialog = osc508_add(tree, root, OSC508_ROLE_ALERTDIALOG, "dialog");
		dialog->label = "Clear history?";
		dialog->described_by[0] = "message";
		dialog->actions = OSC508_ACTION_DISMISS;
		osc508_set_bounds(dialog, 2, 4, 30, 5);
		add_text(tree, dialog, "message", "You can't undo this.", 4, 5);
		add_button(tree, dialog, "cancel", "Cancel", 4, 7);
		add_button(tree, dialog, "clear", "Clear", 15, 7);
	} else {
		snprintf(count, sizeof count, "%d commands", commands);
		add_text(tree, root, "count", count, 0, 0);
		add_button(tree, root, "open", "Clear history", 0, 2);
	}
	tree->focus = focus;
}

static void draw_button(const char *key, const char *label, int col, int row)
{
	const char *style = strcmp(key, focus) == 0 ? "\033[7m" : "";

	printf("\033[%d;%dH%s[ %s ]\033[0m", row + 1, col + 1, style, label);
}

static void draw(void)
{
	printf("\033[H\033[J%d commands", commands);
	draw_button("open", "Clear history", 0, 2);
	if (opened) {
		printf("\033[5;3H┌─ Clear history? ───────────┐");
		printf("\033[6;3H│ You can't undo this.       │");
		printf("\033[7;3H│                            │");
		printf("\033[8;3H│                            │");
		printf("\033[9;3H└────────────────────────────┘");
		draw_button("cancel", "Cancel", 4, 7);
		draw_button("clear", "Clear", 15, 7);
	}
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

static void press(const char *key)
{
	if (strcmp(key, "open") == 0) {
		opened = 1;
		focus = "cancel";
	} else {
		if (strcmp(key, "clear") == 0)
			commands = 0;
		opened = 0;
		focus = "open"; /* back to the button that opened the dialog */
	}
}

static void on_action(void *user, const struct osc508_action *action)
{
	(void)user;
	press(action->name == OSC508_ACTION_DISMISS ? "cancel" : action->key);
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	settings.name = "history";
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
			press(focus); /* Space and Enter */
		else if (opened && strcmp(input, "\033") == 0)
			press("cancel"); /* Escape */
		else if (opened && (strcmp(input, "\t") == 0 || strcmp(input, "\033[Z") == 0))
			focus = strcmp(focus, "cancel") == 0 ? "clear" : "cancel"; /* Tab and Shift+Tab */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
