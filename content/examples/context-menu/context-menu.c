#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define FILES 3
#define ITEMS 3
#define HINT "Press m for a menu"

static const char *files[FILES] = { "app.ts", "login.ts", "menu.ts" };

/* Each item in the menu, with a key that chooses it and what the status says then. */
static const struct {
	const char *label, *key, *done;
} items[ITEMS] = {
	{ "Open", "o", "Opened" },
	{ "Stage", "s", "Staged" },
	{ "Discard", "d", "Discarded" },
};

static struct osc508_client *client;
static int file;      /* the current one */
static int item = -1; /* the current one in the menu, or -1 when it's closed */
static char status[32];

static void describe_menu(struct osc508_tree *tree, struct osc508_element *root)
{
	struct osc508_element *menu, *element;
	int i;

	menu = osc508_add(tree, root, OSC508_ROLE_MENU, "menu");
	menu->label = "Actions";
	menu->actions = OSC508_ACTION_DISMISS;
	osc508_set_bounds(menu, 6, file + 2, 15, ITEMS + 2);
	for (i = 0; i < ITEMS; i++) {
		element = osc508_add(tree, menu, OSC508_ROLE_MENUITEM, items[i].label);
		element->label = items[i].label;
		element->description = items[i].key;
		element->pos = i + 1;
		element->size = ITEMS;
		element->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(element, 7, file + i + 3, 13, 1);
	}
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *list, *option;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Changes";
	list = osc508_add(tree, root, OSC508_ROLE_LISTBOX, "files");
	list->label = "Files";
	list->description = HINT;
	for (i = 0; i < FILES; i++) {
		option = osc508_add(tree, list, OSC508_ROLE_OPTION, files[i]);
		option->label = files[i];
		option->selected = OSC508_BOOL(i == file);
		option->pos = i + 1;
		option->size = FILES;
		option->actions = OSC508_ACTION_FOCUS | OSC508_ACTION_SHOW_CONTEXT_MENU;
		osc508_set_bounds(option, 0, i + 1, 24, 1);
	}
	if (item >= 0)
		describe_menu(tree, root);
	osc508_add(tree, root, OSC508_ROLE_STATUS, "status")->value = status;
	tree->focus = item >= 0 ? items[item].label : files[file];
}

static void draw_at(int col, int row, const char *text)
{
	printf("\033[%d;%dH%s", row + 1, col + 1, text);
}

static void draw(void)
{
	int i;

	printf("\033[H\033[J┌─ Files ──────────────┐\r\n");
	for (i = 0; i < FILES; i++)
		printf("│ %s %-18s │\r\n", i == file ? ">" : " ", files[i]);
	printf("└──────────────────────┘\r\n");
	printf("%s\r\n%s", HINT, status);
	if (item >= 0) {
		draw_at(6, file + 2, "┌─────────────┐");
		for (i = 0; i < ITEMS; i++) {
			draw_at(6, file + i + 3, "│");
			printf("%s %-10s%s \033[0m│", i == item ? "\033[7m" : "",
			       items[i].label, items[i].key);
		}
		draw_at(6, file + ITEMS + 3, "└─────────────┘");
	}
	/* Leaves the terminal's own cursor on the current item, although it's hidden. */
	if (item >= 0)
		draw_at(8, file + item + 3, "");
	else
		draw_at(4, file + 1, "");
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
	if (item >= 0)
		item = (item + step + ITEMS) % ITEMS;
	else if (file + step >= 0 && file + step < FILES)
		file += step;
}

static void open_menu(void)
{
	item = 0;
	status[0] = '\0';
}

static void choose(int index)
{
	snprintf(status, sizeof status, "%s %s", items[index].done, files[file]);
	item = -1; /* closes the menu, which moves the focus back to the file */
}

static void on_key(const char *key)
{
	int i;

	if (strcmp(key, "\033[A") == 0) {
		move(-1); /* Up */
	} else if (strcmp(key, "\033[B") == 0) {
		move(1); /* Down */
	} else if (item < 0) {
		if (strcmp(key, "m") == 0)
			open_menu();
	} else if (strcmp(key, "\033") == 0) {
		item = -1; /* Escape */
	} else if (strcmp(key, "\r") == 0) {
		choose(item); /* Enter */
	} else {
		for (i = 0; i < ITEMS; i++)
			if (strcmp(items[i].key, key) == 0)
				choose(i);
	}
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i;

	(void)user;
	if (action->name == OSC508_ACTION_DISMISS)
		item = -1;
	for (i = 0; i < ITEMS; i++)
		if (strcmp(items[i].label, action->key) == 0)
			choose(i);
	for (i = 0; i < FILES; i++) {
		if (strcmp(files[i], action->key) != 0)
			continue;
		file = i;
		item = -1;
		if (action->name == OSC508_ACTION_SHOW_CONTEXT_MENU)
			open_menu();
	}
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	settings.name = "changes";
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
