#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define TABS 3
#define OPTIONS 2

static struct {
	const char *name, *panel;
	int col; /* where the tab starts on the screen */
	const char *options[OPTIONS];
	int checked[OPTIONS];
} tabs[TABS] = {
	{ "General", "panel 0", 0, { "Save when I leave", "Check spelling" }, { 1, 0 } },
	{ "Display", "panel 1", 10, { "Line numbers", "Wrap long lines" }, { 1, 0 } },
	{ "Sound", "panel 2", 20, { "Ring the bell", "Typing sounds" }, { 0, 0 } },
};

static struct osc508_client *client;
static int tab;
static int focus; /* 0 is the tab, and the options come after it */

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *tablist, *panel, *element;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Notebook";
	tablist = osc508_add(tree, root, OSC508_ROLE_TABLIST, "tabs");
	tablist->label = "Settings";
	for (i = 0; i < TABS; i++) {
		element = osc508_add(tree, tablist, OSC508_ROLE_TAB, tabs[i].name);
		element->label = tabs[i].name;
		element->selected = OSC508_BOOL(i == tab);
		element->pos = i + 1;
		element->size = TABS;
		element->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(element, tabs[i].col, 0, (int)strlen(tabs[i].name) + 2, 1);
	}
	/* Only the panel that's on the screen is in the tree. */
	panel = osc508_add(tree, root, OSC508_ROLE_TABPANEL, tabs[tab].panel);
	panel->label = tabs[tab].name;
	for (i = 0; i < OPTIONS; i++) {
		const char *option = tabs[tab].options[i];

		element = osc508_add(tree, panel, OSC508_ROLE_CHECKBOX, option);
		element->label = option;
		element->checked = OSC508_BOOL(tabs[tab].checked[i]);
		element->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(element, 0, i + 2, (int)strlen(option) + 4, 1);
	}
	tree->focus = focus == 0 ? tabs[tab].name : tabs[tab].options[focus - 1];
}

static void draw(void)
{
	int i;

	printf("\033[H\033[J");
	for (i = 0; i < TABS; i++)
		printf(i == tab ? "\033[1;%dH%s[%s]\033[0m" : "\033[1;%dH%s %s \033[0m",
		       tabs[i].col + 1, i == tab && focus == 0 ? "\033[7m" : "", tabs[i].name);
	printf("\r\n");
	for (i = 0; i < OPTIONS; i++)
		printf("\r\n%s[%s] %s\033[0m", focus == i + 1 ? "\033[7m" : "",
		       tabs[tab].checked[i] ? "x" : " ", tabs[tab].options[i]);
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

static void toggle(void)
{
	tabs[tab].checked[focus - 1] = !tabs[tab].checked[focus - 1];
}

static void on_key(const char *key)
{
	if (strcmp(key, "\t") == 0)
		focus = (focus + 1) % (OPTIONS + 1);
	else if (strcmp(key, "\033[Z") == 0)
		focus = (focus + OPTIONS) % (OPTIONS + 1); /* Shift+Tab */
	else if (strcmp(key, "\033[D") == 0 && focus == 0)
		tab = (tab + TABS - 1) % TABS; /* Left */
	else if (strcmp(key, "\033[C") == 0 && focus == 0)
		tab = (tab + 1) % TABS; /* Right */
	else if (strcmp(key, " ") == 0 && focus > 0)
		toggle();
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i;

	(void)user;
	for (i = 0; i < TABS; i++) {
		if (strcmp(tabs[i].name, action->key) == 0) {
			tab = i;
			focus = 0;
			return;
		}
	}
	for (i = 0; i < OPTIONS; i++) {
		if (strcmp(tabs[tab].options[i], action->key) == 0) {
			focus = i + 1;
			toggle();
		}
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
		on_key(input);
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
