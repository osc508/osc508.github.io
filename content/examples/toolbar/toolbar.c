#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define BUTTONS 3
#define TASKS 3

enum { DONE, MOVE_UP, MOVE_DOWN };

static const char *const buttons[BUTTONS] = { "Done", "Move up", "Move down" };

static struct task {
	const char *name;
	int done;
} tasks[TASKS] = {
	{ "Water the plants", 0 },
	{ "Call Sam", 1 },
	{ "Book a train", 0 },
};

static struct osc508_client *client;
static int task;   /* the current one in the list */
static int button; /* the one in the toolbar that Tab goes to */
static int in_toolbar;

/* The first task can't move up, and the last one can't move down. */
static int is_enabled(int i)
{
	if (i == MOVE_UP)
		return task > 0;
	if (i == MOVE_DOWN)
		return task < TASKS - 1;
	return 1;
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *toolbar, *list, *element;
	int i, col = 0, width;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "To do";

	toolbar = osc508_add(tree, root, OSC508_ROLE_TOOLBAR, "toolbar");
	toolbar->label = "Task";
	for (i = 0; i < BUTTONS; i++) {
		width = (int)strlen(buttons[i]) + 4;
		element = osc508_add(tree, toolbar, OSC508_ROLE_BUTTON, buttons[i]);
		element->label = buttons[i];
		if (i == DONE)
			element->pressed = OSC508_BOOL(tasks[task].done);
		if (is_enabled(i))
			element->actions = OSC508_ACTION_CLICK;
		else
			element->disabled = 1;
		osc508_set_bounds(element, col, 0, width, 1);
		col += width + 1;
	}

	list = osc508_add(tree, root, OSC508_ROLE_LISTBOX, "tasks");
	list->label = "Tasks";
	for (i = 0; i < TASKS; i++) {
		element = osc508_add(tree, list, OSC508_ROLE_OPTION, tasks[i].name);
		element->label = tasks[i].name;
		element->selected = OSC508_BOOL(i == task);
		element->checked = OSC508_BOOL(tasks[i].done);
		element->pos = i + 1;
		element->size = TASKS;
		element->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(element, 0, i + 2, (int)strlen(tasks[i].name) + 6, 1);
	}
	tree->focus = in_toolbar ? buttons[button] : tasks[task].name;
}

static void draw(void)
{
	int i;

	printf("\033[H\033[J");
	for (i = 0; i < BUTTONS; i++) {
		char mark = i == DONE && tasks[task].done ? '*' : ' ';
		printf("%s%s[%c%s%c]\033[0m ", is_enabled(i) ? "" : "\033[2m",
		       in_toolbar && i == button ? "\033[7m" : "", mark, buttons[i], mark);
	}
	printf("\r\n\r\n");
	for (i = 0; i < TASKS; i++)
		printf("%s%c [%c] %s\033[0m\r\n", !in_toolbar && i == task ? "\033[7m" : "",
		       i == task ? '>' : ' ', tasks[i].done ? 'x' : ' ', tasks[i].name);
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

static void press(int i)
{
	struct task moved = tasks[task];
	char place[64];

	if (!is_enabled(i))
		return;
	if (i == DONE) {
		tasks[task].done = !tasks[task].done;
		return;
	}
	i = i == MOVE_UP ? task - 1 : task + 1;
	tasks[task] = tasks[i];
	tasks[i] = moved;
	task = i;
	/* The focus is still on the button, so nothing else says where the task went. */
	snprintf(place, sizeof place, "%s, %d of %d", moved.name, task + 1, TASKS);
	osc508_announce(client, place, OSC508_PRIORITY_POLITE);
}

static int is_key(const char *input, const char *key, const char *other)
{
	return strcmp(input, key) == 0 || strcmp(input, other) == 0;
}

static void on_key(const char *input)
{
	if (is_key(input, "\t", "\033[Z")) { /* Tab and Shift+Tab */
		in_toolbar = !in_toolbar;
	} else if (in_toolbar) {
		if (is_key(input, " ", "\r"))
			press(button);
		else if (strcmp(input, "\033[D") == 0 && button > 0)
			button--; /* Left */
		else if (strcmp(input, "\033[C") == 0 && button < BUTTONS - 1)
			button++; /* Right */
		else if (is_key(input, "\033[H", "\033[1~"))
			button = 0; /* Home */
		else if (is_key(input, "\033[F", "\033[4~"))
			button = BUTTONS - 1; /* End */
	} else {
		if (strcmp(input, "\033[A") == 0 && task > 0)
			task--; /* Up */
		else if (strcmp(input, "\033[B") == 0 && task < TASKS - 1)
			task++; /* Down */
	}
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i;

	(void)user;
	for (i = 0; i < BUTTONS; i++) {
		if (strcmp(buttons[i], action->key) == 0) {
			press(i);
			return;
		}
	}
	for (i = 0; i < TASKS; i++) {
		if (strcmp(tasks[i].name, action->key) == 0) {
			task = i;
			in_toolbar = 0;
		}
	}
}

int main(void)
{
	struct osc508_options config = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	config.name = "tasks";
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
