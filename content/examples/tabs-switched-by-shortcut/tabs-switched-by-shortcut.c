#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define TABS 3

static const struct {
	const char *key, *name;
	int col; /* where the tab starts on the screen */
	int count;
	const char *items[3];
} tabs[TABS] = {
	{ "tab 0", "Local branches", 0, 3, { "main", "login-redirect", "dark-mode" } },
	{ "tab 1", "Remotes", 17, 2, { "origin", "upstream" } },
	{ "tab 2", "Tags", 27, 3, { "v1.0.0", "v1.1.0", "v2.0.0" } },
};

static struct osc508_client *client;
static int tab;
static int current[TABS]; /* the item that the user is on in each tab */

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *tablist, *listbox, *element;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Repository";
	tablist = osc508_add(tree, root, OSC508_ROLE_TABLIST, "tabs");
	tablist->label = "Branches";
	for (i = 0; i < TABS; i++) {
		element = osc508_add(tree, tablist, OSC508_ROLE_TAB, tabs[i].key);
		element->label = tabs[i].name;
		element->selected = OSC508_BOOL(i == tab);
		element->pos = i + 1;
		element->size = TABS;
		element->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(element, tabs[i].col, 0, (int)strlen(tabs[i].name) + 2, 1);
	}
	/* The list has the tab's name, because the focus never goes to the tab. */
	listbox = osc508_add(tree, root, OSC508_ROLE_LISTBOX, tabs[tab].name);
	listbox->label = tabs[tab].name;
	for (i = 0; i < tabs[tab].count; i++) {
		const char *item = tabs[tab].items[i];

		element = osc508_add(tree, listbox, OSC508_ROLE_OPTION, item);
		element->label = item;
		element->selected = OSC508_BOOL(i == current[tab]);
		element->pos = i + 1;
		element->size = tabs[tab].count;
		element->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(element, 0, i + 2, (int)strlen(item) + 2, 1);
	}
	tree->focus = tabs[tab].items[current[tab]];
}

static void draw(void)
{
	int i;

	printf("\033[H\033[J");
	for (i = 0; i < TABS; i++)
		printf("\033[1;%dH%s %s \033[0m", tabs[i].col + 1,
		       i == tab ? "\033[7m" : "", tabs[i].name);
	printf("\r\n");
	for (i = 0; i < tabs[tab].count; i++)
		printf("\r\n%s %s", i == current[tab] ? ">" : " ", tabs[tab].items[i]);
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
	for (i = 0; i < TABS; i++) {
		if (strcmp(tabs[i].key, action->key) == 0) {
			tab = i;
			return;
		}
	}
	for (i = 0; i < tabs[tab].count; i++)
		if (strcmp(tabs[tab].items[i], action->key) == 0)
			current[tab] = i;
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	settings.name = "branches";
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
		if (strcmp(input, "[") == 0)
			tab = (tab + TABS - 1) % TABS;
		else if (strcmp(input, "]") == 0)
			tab = (tab + 1) % TABS;
		else if (strcmp(input, "\033[A") == 0 && current[tab] > 0)
			current[tab]--; /* Up */
		else if (strcmp(input, "\033[B") == 0 && current[tab] < tabs[tab].count - 1)
			current[tab]++; /* Down */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
