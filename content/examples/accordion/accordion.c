#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define SECTIONS 3
#define ROWS 9 /* when all of the sections are open */

/* The keys of each section's heading and of the region with its settings. */
static const char *const headings[SECTIONS] = {
	"Appearance heading", "Editor heading", "Privacy heading",
};
static const char *const panels[SECTIONS] = {
	"Appearance settings", "Editor settings", "Privacy settings",
};

/* Each section's heading, and then the settings in it. */
static const char *const names[ROWS] = {
	"Appearance", "Dark theme",    "Compact rows",
	"Editor",     "Word wrap",     "Line numbers",
	"Privacy",    "Crash reports", "Usage statistics",
};

static struct osc508_client *client;
static int on[ROWS] = { [4] = 1 }; /* whether the setting is on, or the section is open */
static int focus;

static int is_section(int i)
{
	return i % 3 == 0;
}

/* The settings are only on the screen while their section is open. */
static int is_shown(int i)
{
	return is_section(i) || on[i - i % 3];
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *heading, *button, *checkbox, *panel = NULL;
	int i, row = 0, width;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Settings";
	for (i = 0; i < ROWS; i++) {
		if (!is_shown(i))
			continue;
		row++;
		width = (int)strlen(names[i]);
		if (!is_section(i)) {
			checkbox = osc508_add(tree, panel, OSC508_ROLE_CHECKBOX, names[i]);
			checkbox->label = names[i];
			checkbox->checked = OSC508_BOOL(on[i]);
			checkbox->actions = OSC508_ACTION_CLICK;
			osc508_set_bounds(checkbox, 2, row, width + 4, 1);
			continue;
		}
		heading = osc508_add(tree, root, OSC508_ROLE_HEADING, headings[i / 3]);
		heading->level = 1;
		button = osc508_add(tree, heading, OSC508_ROLE_BUTTON, names[i]);
		button->label = names[i]; /* without the arrow in front of it */
		button->expanded = OSC508_BOOL(on[i]);
		button->actions = OSC508_ACTION_CLICK;
		button->actions |= on[i] ? OSC508_ACTION_COLLAPSE : OSC508_ACTION_EXPAND;
		osc508_set_bounds(button, 0, row, width + 2, 1);
		if (on[i]) {
			button->controls[0] = panels[i / 3];
			panel = osc508_add(tree, root, OSC508_ROLE_REGION, panels[i / 3]);
			panel->label = names[i];
		}
	}
	tree->focus = names[focus];
}

static void draw(void)
{
	const char *mark;
	int i;

	printf("\033[H\033[JSettings\r\n");
	for (i = 0; i < ROWS; i++) {
		if (!is_shown(i))
			continue;
		if (is_section(i))
			mark = on[i] ? "▾" : "▸";
		else
			mark = on[i] ? "[x]" : "[ ]";
		printf("%s%s%s %s\033[0m\r\n", is_section(i) ? "" : "  ",
		       i == focus ? "\033[7m" : "", mark, names[i]);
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

static void move(int step)
{
	do
		focus = (focus + step + ROWS) % ROWS;
	while (!is_shown(focus));
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i;

	(void)user;
	for (i = 0; i < ROWS; i++) {
		if (strcmp(names[i], action->key) != 0)
			continue;
		focus = i;
		if (action->name == OSC508_ACTION_CLICK)
			on[i] = !on[i];
		else
			on[i] = action->name == OSC508_ACTION_EXPAND;
	}
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	settings.name = "settings";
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
		if (strcmp(input, " ") == 0 || (strcmp(input, "\r") == 0 && is_section(focus)))
			on[focus] = !on[focus]; /* Space and Enter */
		else if (strcmp(input, "\t") == 0)
			move(1);
		else if (strcmp(input, "\033[Z") == 0)
			move(-1); /* Shift+Tab */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
