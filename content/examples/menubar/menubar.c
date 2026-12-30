#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define MENUS 3
#define ITEMS 3 /* in each menu */

static const struct {
	const char *label;
	const char *items[ITEMS];
} menus[MENUS] = {
	{ "File", { "Open", "Rename", "Delete" } },
	{ "Edit", { "Cut", "Copy", "Paste" } },
	{ "View", { "Hidden Files", "Sort By Name", "Sort By Size" } },
};

static struct osc508_client *client;
static int menu;      /* the current one */
static int item = -1; /* the current one in the open menu, or -1 when it's closed */
static int hidden_files;
static const char *sort = "Sort By Name";
static char status[32];

/*
 * Items that turn on and off have a role of their own, and so do items that
 * belong together, where only one is on at a time.
 */
static enum osc508_role role_of(const char *label)
{
	if (strcmp(label, "Hidden Files") == 0)
		return OSC508_ROLE_MENUITEMCHECKBOX;
	if (strncmp(label, "Sort", 4) == 0)
		return OSC508_ROLE_MENUITEMRADIO;
	return OSC508_ROLE_MENUITEM;
}

static int is_checked(const char *label)
{
	if (role_of(label) == OSC508_ROLE_MENUITEMCHECKBOX)
		return hidden_files;
	return strcmp(label, sort) == 0;
}

static void describe_menu(struct osc508_tree *tree, struct osc508_element *root)
{
	const char *key = osc508_text(tree, "%s menu", menus[menu].label);
	struct osc508_element *list, *element;
	int i;

	list = osc508_add(tree, root, OSC508_ROLE_MENU, key);
	list->label = menus[menu].label;
	list->actions = OSC508_ACTION_DISMISS;
	osc508_set_bounds(list, menu * 6, 1, 20, ITEMS + 2);
	for (i = 0; i < ITEMS; i++) {
		const char *label = menus[menu].items[i];

		element = osc508_add(tree, list, role_of(label), label);
		element->label = label;
		if (element->role != OSC508_ROLE_MENUITEM)
			element->checked = OSC508_BOOL(is_checked(label));
		element->pos = i + 1;
		element->size = ITEMS;
		element->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(element, menu * 6 + 1, i + 2, 18, 1);
	}
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *bar, *title;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "File manager";
	bar = osc508_add(tree, root, OSC508_ROLE_MENUBAR, "menubar");
	bar->label = "Main menu";
	for (i = 0; i < MENUS; i++) {
		int is_open = i == menu && item >= 0;

		title = osc508_add(tree, bar, OSC508_ROLE_MENUITEM, menus[i].label);
		title->label = menus[i].label;
		title->expanded = OSC508_BOOL(is_open);
		if (is_open)
			title->controls[0] = osc508_text(tree, "%s menu", menus[i].label);
		title->pos = i + 1;
		title->size = MENUS;
		title->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(title, i * 6, 0, 6, 1);
	}
	if (item >= 0)
		describe_menu(tree, root);
	osc508_add(tree, root, OSC508_ROLE_STATUS, "status")->value = status;
	tree->focus = item >= 0 ? menus[menu].items[item] : menus[menu].label;
}

static void draw_at(int col, int row, const char *text)
{
	printf("\033[%d;%dH%s", row + 1, col + 1, text);
}

static void draw(void)
{
	int i, col = menu * 6;

	printf("\033[H\033[J");
	for (i = 0; i < MENUS; i++)
		printf("%s %s \033[0m", i == menu ? "\033[7m" : "", menus[i].label);
	draw_at(0, 7, status);
	if (item >= 0) {
		draw_at(col, 1, "┌──────────────────┐");
		for (i = 0; i < ITEMS; i++) {
			const char *label = menus[menu].items[i];

			draw_at(col, i + 2, "│");
			printf("%s %s %-15s\033[0m│", i == item ? "\033[7m" : "",
			       is_checked(label) ? "*" : " ", label);
		}
		draw_at(col, ITEMS + 2, "└──────────────────┘");
	}
	/* Leaves the terminal's own cursor on the current item, although it's hidden. */
	draw_at(col + 1, item >= 0 ? item + 2 : 0, "");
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

/* Up and down. In a closed menu, down opens it on the first item and up on the last. */
static void move_item(int step)
{
	if (item >= 0)
		item = (item + step + ITEMS) % ITEMS;
	else
		item = step > 0 ? 0 : ITEMS - 1;
	status[0] = '\0';
}

/* Left and right. An open menu closes, and the one beside it opens. */
static void move_menu(int step)
{
	menu = (menu + step + MENUS) % MENUS;
	if (item >= 0)
		item = 0;
}

static void choose(void)
{
	const char *label = menus[menu].items[item];
	const char *result = "chosen";

	if (role_of(label) == OSC508_ROLE_MENUITEMCHECKBOX)
		hidden_files = !hidden_files;
	if (role_of(label) == OSC508_ROLE_MENUITEMRADIO)
		sort = label;
	if (role_of(label) != OSC508_ROLE_MENUITEM)
		result = is_checked(label) ? "on" : "off";
	snprintf(status, sizeof status, "%s %s", label, result);
	item = -1; /* closes the menu */
}

static void on_key(const char *key)
{
	if (strcmp(key, "\033[A") == 0)
		move_item(-1); /* Up */
	else if (strcmp(key, "\033[B") == 0)
		move_item(1); /* Down */
	else if (strcmp(key, "\033[C") == 0)
		move_menu(1); /* Right */
	else if (strcmp(key, "\033[D") == 0)
		move_menu(-1); /* Left */
	else if (strcmp(key, "\033") == 0)
		item = -1; /* Escape */
	else if (strcmp(key, "\r") != 0 && strcmp(key, " ") != 0)
		return;
	else if (item < 0) /* Enter and Space */
		move_item(1);
	else
		choose();
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i;

	(void)user;
	if (action->name == OSC508_ACTION_DISMISS) {
		item = -1;
		return;
	}
	for (i = 0; i < MENUS; i++) {
		if (strcmp(menus[i].label, action->key) == 0) {
			item = i == menu && item >= 0 ? -1 : 0;
			menu = i;
			return;
		}
	}
	for (i = 0; i < ITEMS; i++) {
		if (strcmp(menus[menu].items[i], action->key) == 0) {
			item = i;
			choose();
			return;
		}
	}
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	settings.name = "files";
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
