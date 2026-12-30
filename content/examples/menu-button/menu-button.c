#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define ITEMS 3

static const char *items[ITEMS] = { "File", "Folder", "Link" };

static struct osc508_client *client;
static int item = -1; /* the current one in the menu, or -1 when it's closed */
static char status[32];

static void describe_menu(struct osc508_tree *tree, struct osc508_element *root)
{
	struct osc508_element *menu, *element;
	int i;

	menu = osc508_add(tree, root, OSC508_ROLE_MENU, "menu");
	menu->label = "New";
	menu->actions = OSC508_ACTION_DISMISS;
	osc508_set_bounds(menu, 0, 1, 12, ITEMS + 2);
	for (i = 0; i < ITEMS; i++) {
		element = osc508_add(tree, menu, OSC508_ROLE_MENUITEM, items[i]);
		element->label = items[i];
		element->pos = i + 1;
		element->size = ITEMS;
		element->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(element, 1, i + 2, 10, 1);
	}
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *button;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "File manager";
	button = osc508_add(tree, root, OSC508_ROLE_BUTTON, "new");
	button->label = "New";
	button->expanded = OSC508_BOOL(item >= 0);
	button->actions = OSC508_ACTION_CLICK;
	osc508_set_bounds(button, 0, 0, 9, 1);
	if (item >= 0) {
		button->controls[0] = "menu";
		describe_menu(tree, root);
	}
	osc508_add(tree, root, OSC508_ROLE_STATUS, "status")->value = status;
	tree->focus = item >= 0 ? items[item] : "new";
}

static void draw_at(int col, int row, const char *text)
{
	printf("\033[%d;%dH%s", row + 1, col + 1, text);
}

static void draw(void)
{
	int i;

	printf("\033[H\033[J%s[ New v ]\033[0m", item < 0 ? "\033[7m" : "");
	draw_at(0, 7, status);
	if (item >= 0) {
		draw_at(0, 1, "┌──────────┐");
		for (i = 0; i < ITEMS; i++) {
			draw_at(0, i + 2, "│");
			printf("%s %-9s\033[0m│", i == item ? "\033[7m" : "", items[i]);
		}
		draw_at(0, ITEMS + 2, "└──────────┘");
	}
	/* Leaves the terminal's own cursor on the current item, although it's hidden. */
	draw_at(2, item >= 0 ? item + 2 : 0, "");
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

static void open_menu(int index)
{
	item = index;
	status[0] = '\0';
}

static void choose(void)
{
	snprintf(status, sizeof status, "%s created", items[item]);
	item = -1; /* closes the menu, which moves the focus back to the button */
}

static void on_key(const char *key)
{
	int is_enter = strcmp(key, "\r") == 0 || strcmp(key, " ") == 0; /* or Space */
	int is_up = strcmp(key, "\033[A") == 0;
	int is_down = strcmp(key, "\033[B") == 0;

	if (item < 0) {
		if (is_enter || is_down)
			open_menu(0);
		else if (is_up)
			open_menu(ITEMS - 1);
	} else if (is_up) {
		item = (item + ITEMS - 1) % ITEMS;
	} else if (is_down) {
		item = (item + 1) % ITEMS;
	} else if (is_enter) {
		choose();
	} else if (strcmp(key, "\033") == 0) {
		item = -1; /* Escape */
	}
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i;

	(void)user;
	if (action->name == OSC508_ACTION_DISMISS) {
		item = -1;
	} else if (strcmp(action->key, "new") == 0) {
		if (item < 0)
			open_menu(0);
		else
			item = -1;
	} else {
		for (i = 0; i < ITEMS; i++) {
			if (strcmp(items[i], action->key) == 0) {
				item = i;
				choose();
				return;
			}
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
