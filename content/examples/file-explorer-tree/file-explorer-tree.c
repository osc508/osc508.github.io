#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define FILES 10

static struct {
	const char *name;
	int folder; /* the number of the folder it's in, or -1 */
	int is_folder, is_open;
} files[FILES] = {
	{ "src", -1, 1, 0 },
	{ "components", 0, 1, 0 },
	{ "button.tsx", 1, 0, 0 },
	{ "menu.tsx", 1, 0, 0 },
	{ "app.ts", 0, 0, 0 },
	{ "login.ts", 0, 0, 0 },
	{ "tests", -1, 1, 0 },
	{ "login.test.ts", 6, 0, 0 },
	{ "package.json", -1, 0, 0 },
	{ "README.md", -1, 0, 0 },
};

static struct osc508_client *client;
static int current;
static char status[32];

/* Only what's in open folders is on the screen. */
static int is_shown(int i)
{
	int folder = files[i].folder;

	return folder < 0 || (files[folder].is_open && is_shown(folder));
}

static int level(int i)
{
	return files[i].folder < 0 ? 1 : level(files[i].folder) + 1;
}

/* Describes what's in a folder. What's in an open folder goes inside its element. */
static void describe_items(struct osc508_tree *tree, struct osc508_element *parent, int folder)
{
	struct osc508_element *item;
	int i, row = 0, pos = 0, size = 0;

	for (i = 0; i < FILES; i++)
		size += files[i].folder == folder;
	for (i = 0; i < FILES; i++) {
		row += is_shown(i);
		if (files[i].folder != folder)
			continue;
		item = osc508_add(tree, parent, OSC508_ROLE_TREEITEM, files[i].name);
		item->label = files[i].name;
		item->selected = OSC508_BOOL(i == current);
		item->level = level(i);
		item->pos = ++pos;
		item->size = size;
		item->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(item, 0, row, 26, 1);
		if (files[i].is_folder) {
			item->expanded = OSC508_BOOL(files[i].is_open);
			item->actions |= files[i].is_open ? OSC508_ACTION_COLLAPSE
							  : OSC508_ACTION_EXPAND;
		}
		if (files[i].is_open)
			describe_items(tree, item, i);
	}
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *list;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "File explorer";
	list = osc508_add(tree, root, OSC508_ROLE_TREE, "files");
	list->label = "Files";
	describe_items(tree, list, -1);
	osc508_add(tree, root, OSC508_ROLE_STATUS, "status")->value = status;
	tree->focus = files[current].name;
}

static void draw(void)
{
	int i, indent;

	printf("\033[H\033[J┌─ Files ────────────────┐\r\n");
	for (i = 0; i < FILES; i++) {
		if (!is_shown(i))
			continue;
		indent = 2 * (level(i) - 1);
		printf("│ %s %*s%s %-*s │\r\n", i == current ? ">" : " ", indent, "",
		       !files[i].is_folder ? " " : files[i].is_open ? "-" : "+",
		       18 - indent, files[i].name);
	}
	printf("└────────────────────────┘\r\n");
	printf("%s", status);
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

/* Moves to the next file or folder on the screen, up (-1) or down (1). */
static int move(int step)
{
	int i;

	for (i = current + step; i >= 0 && i < FILES; i += step) {
		if (is_shown(i)) {
			current = i;
			return 1;
		}
	}
	return 0;
}

static void right(void)
{
	if (files[current].is_open)
		move(1); /* to the first file in the folder */
	else if (files[current].is_folder)
		files[current].is_open = 1;
}

static void left(void)
{
	if (files[current].is_open)
		files[current].is_open = 0;
	else if (files[current].folder >= 0)
		current = files[current].folder;
}

static void enter(void)
{
	if (files[current].is_folder)
		files[current].is_open = !files[current].is_open;
	else
		snprintf(status, sizeof status, "Opened %s", files[current].name);
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i;

	(void)user;
	for (i = 0; i < FILES; i++) {
		if (strcmp(files[i].name, action->key) != 0)
			continue;
		current = i;
		if (action->name == OSC508_ACTION_CLICK)
			enter();
		else
			files[i].is_open = action->name == OSC508_ACTION_EXPAND;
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
		if (strcmp(input, "\033[A") == 0)
			move(-1); /* Up */
		else if (strcmp(input, "\033[B") == 0)
			move(1); /* Down */
		else if (strcmp(input, "\033[C") == 0)
			right(); /* Right */
		else if (strcmp(input, "\033[D") == 0)
			left(); /* Left */
		else if (strcmp(input, "\033[H") == 0)
			while (move(-1)); /* Home */
		else if (strcmp(input, "\033[F") == 0)
			while (move(1)); /* End */
		else if (strcmp(input, "\r") == 0)
			enter(); /* Enter */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
