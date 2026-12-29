#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define COMMITS 10
#define ROWS 5 /* how many commits fit on the screen */

static const struct {
	const char *hash, *author, *message;
} commits[COMMITS] = {
	{ "4e0e2c1", "Ada", "Fix login redirect" },
	{ "c5ff174", "Sam", "Add dark mode" },
	{ "91b3d07", "Ada", "Speed up search" },
	{ "e27a6f5", "Kim", "Update the install guide" },
	{ "0d48c9b", "Sam", "Remove unused icons" },
	{ "7fa15e2", "Kim", "Sort invoices by date" },
	{ "b60c83d", "Ada", "Handle empty passwords" },
	{ "3c9e7a4", "Sam", "Translate the menu" },
	{ "a8d2f16", "Kim", "Cache profile pictures" },
	{ "5b71e0c", "Ada", "Create the project" },
};

static struct osc508_client *client;
static int current;
static int top; /* the first commit on the screen */
static char status[32];

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	static char descriptions[ROWS][32];
	struct osc508_element *root, *listbox, *option;
	int i, row;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Commit picker";
	listbox = osc508_add(tree, root, OSC508_ROLE_LISTBOX, "commits");
	listbox->label = "Commits";
	for (row = 0; row < ROWS; row++) { /* only the commits on the screen */
		i = top + row;
		snprintf(descriptions[row], sizeof descriptions[row], "%s, %s",
			 commits[i].author, commits[i].hash);
		option = osc508_add(tree, listbox, OSC508_ROLE_OPTION, commits[i].hash);
		option->label = commits[i].message;
		option->description = descriptions[row];
		option->selected = OSC508_BOOL(i == current);
		option->pos = i + 1;
		option->size = COMMITS;
		option->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(option, 0, row + 1, 44, 1);
	}
	osc508_add(tree, root, OSC508_ROLE_STATUS, "status")->value = status;
	tree->focus = commits[current].hash;
}

static void draw(void)
{
	int i;

	printf("\033[H\033[J┌─ Commits ────────────────────────────────┐\r\n");
	for (i = top; i < top + ROWS; i++)
		printf("│ %s %s %s %-26s │\r\n", i == current ? ">" : " ",
		       commits[i].hash, commits[i].author, commits[i].message);
	printf("└──────────────────────────────────────────┘\r\n");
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

static void move(int to)
{
	current = to < 0 ? 0 : to >= COMMITS ? COMMITS - 1 : to;
	/* Scrolls it into view. */
	if (top > current)
		top = current;
	if (top < current - ROWS + 1)
		top = current - ROWS + 1;
}

static void pick(void)
{
	snprintf(status, sizeof status, "Checked out %s", commits[current].hash);
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i;

	(void)user;
	for (i = 0; i < COMMITS; i++) {
		if (strcmp(commits[i].hash, action->key) == 0) {
			move(i);
			pick();
		}
	}
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	settings.name = "commits";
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
			move(current - 1); /* Up */
		else if (strcmp(input, "\033[B") == 0)
			move(current + 1); /* Down */
		else if (strcmp(input, "\033[H") == 0)
			move(0); /* Home */
		else if (strcmp(input, "\033[F") == 0)
			move(COMMITS - 1); /* End */
		else if (strcmp(input, "\r") == 0)
			pick(); /* Enter */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
