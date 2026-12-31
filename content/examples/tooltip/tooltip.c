#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define BUTTONS 3

/* Each button, with its tooltip and what it says when it's done. */
static const struct {
	const char *label, *tooltip, *done;
} buttons[BUTTONS] = {
	{ "Fetch", "Gets new commits, but leaves your files alone", "Fetched" },
	{ "Pull", "Gets new commits and adds them to your branch", "Pulled" },
	{ "Push", "Sends your commits to the server", "Pushed" },
};

static struct osc508_client *client;
static int focus;
static int is_open = 1; /* whether the tooltip of the button with the focus is showing */
static const char *status = "";

/* The column that a button starts in, and its tooltip too. */
static int left(int button)
{
	int i, col = 0;

	for (i = 0; i < button; i++)
		col += (int)strlen(buttons[i].label) + 5;
	return col;
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *element;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Repository";
	for (i = 0; i < BUTTONS; i++) {
		element = osc508_add(tree, root, OSC508_ROLE_BUTTON, buttons[i].label);
		element->label = buttons[i].label;
		element->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(element, left(i), 0, (int)strlen(buttons[i].label) + 4, 1);
		if (!is_open || i != focus)
			continue;
		element->described_by[0] = "tooltip";
		element = osc508_add(tree, root, OSC508_ROLE_TOOLTIP, "tooltip");
		element->label = buttons[i].tooltip;
		element->actions = OSC508_ACTION_DISMISS;
		osc508_set_bounds(element, left(i), 1, (int)strlen(buttons[i].tooltip) + 4, 3);
	}
	osc508_add(tree, root, OSC508_ROLE_STATUS, "status")->value = status;
	tree->focus = buttons[focus].label; /* never the tooltip */
}

static void draw_at(int col, int row)
{
	printf("\033[%d;%dH", row + 1, col + 1);
}

/* Draws the top or the bottom of a box around some text. */
static void draw_line(const char *start, const char *text, const char *end)
{
	size_t i;

	fputs(start, stdout);
	for (i = 0; i < strlen(text) + 2; i++)
		fputs("─", stdout);
	fputs(end, stdout);
}

static void draw(void)
{
	int i;

	printf("\033[H\033[J");
	for (i = 0; i < BUTTONS; i++)
		printf("%s[ %s ]\033[0m ", i == focus ? "\033[7m" : "", buttons[i].label);
	if (is_open) {
		const char *tooltip = buttons[focus].tooltip;
		draw_at(left(focus), 1);
		draw_line("┌", tooltip, "┐");
		draw_at(left(focus), 2);
		printf("│ %s │", tooltip);
		draw_at(left(focus), 3);
		draw_line("└", tooltip, "┘");
	}
	draw_at(0, 5);
	fputs(status, stdout);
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

static void move(int step)
{
	focus = (focus + step + BUTTONS) % BUTTONS;
	is_open = 1;
}

static void press(int i)
{
	status = buttons[i].done; /* a real program would run Git here */
}

static void on_key(const char *input)
{
	if (strcmp(input, "\t") == 0)
		move(1);
	else if (strcmp(input, "\033[Z") == 0)
		move(-1); /* Shift+Tab */
	else if (strcmp(input, "\033") == 0)
		is_open = 0; /* Escape */
	else if (strcmp(input, " ") == 0 || strcmp(input, "\r") == 0)
		press(focus);
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i;

	(void)user;
	if (action->name == OSC508_ACTION_DISMISS)
		is_open = 0;
	for (i = 0; i < BUTTONS; i++)
		if (strcmp(buttons[i].label, action->key) == 0)
			press(i);
}

int main(void)
{
	struct osc508_options config = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	config.name = "repository";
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
		on_key(input);
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
