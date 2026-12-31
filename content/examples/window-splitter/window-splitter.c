#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define FILES 3
#define LINES 3
#define TOTAL 50 /* columns for both panes */
#define LEAST 20 /* percent for the left pane */
#define MOST 80
#define STEP 10

static const char *const files[FILES] = { "groceries.txt", "to-do.txt", "birthdays.txt" };
static const char *const lines[FILES][LINES] = {
	{ "Oat milk and bread", "Tomatoes", "Dark chocolate" },
	{ "Water the plants", "Call Sam", "Book a train to Malmö" },
	{ "Kim, 4 March", "Ada, 19 June", "Sam, 2 November" },
};

static struct osc508_client *client;
static int split = 40; /* percent for the left pane */
static int current;
static int on_splitter; /* whether the focus is on the splitter instead of the list */

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	static const char *const keys[LINES] = { "line 0", "line 1", "line 2" };
	struct osc508_element *root, *list, *option, *splitter, *preview;
	int i, cols = TOTAL * split / 100;

	root = osc508_add(tree, NULL, OSC508_ROLE_REGION, "root");
	root->label = "Notes";
	list = osc508_add(tree, root, OSC508_ROLE_LISTBOX, "files");
	list->label = "Files";
	for (i = 0; i < FILES; i++) {
		option = osc508_add(tree, list, OSC508_ROLE_OPTION, files[i]);
		option->label = files[i]; /* all of it, even if the pane is too narrow for it */
		option->selected = OSC508_BOOL(i == current);
		option->pos = i + 1;
		option->size = FILES;
		option->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(option, 0, i, cols, 1);
	}
	splitter = osc508_add(tree, root, OSC508_ROLE_SEPARATOR, "splitter");
	splitter->label = "Files"; /* the pane that it makes wider */
	osc508_set_number(splitter, split, LEAST, MOST);
	osc508_set_step(splitter, STEP);
	splitter->controls[0] = "files";
	splitter->actions = OSC508_ACTION_INCREMENT | OSC508_ACTION_DECREMENT;
	osc508_set_bounds(splitter, cols, 0, 1, FILES);
	preview = osc508_add(tree, root, OSC508_ROLE_GROUP, "preview");
	preview->label = files[current];
	for (i = 0; i < LINES; i++)
		osc508_add(tree, preview, OSC508_ROLE_TEXT, keys[i])->label = lines[current][i];
	tree->focus = on_splitter ? "splitter" : files[current];
}

/* Writes the text, and cuts it off or adds spaces to it, so that it fills the pane. */
static void write_fit(const char *text, int cols)
{
	for (; *text && cols > 0; cols--) {
		do
			putchar(*text++);
		while ((*text & 0xc0) == 0x80); /* the rest of the character, in UTF-8 */
	}
	printf("%*s", cols, "");
}

static void draw(void)
{
	int i, cols = TOTAL * split / 100;

	printf("\033[H\033[J");
	for (i = 0; i < FILES; i++) {
		printf(i == current && !on_splitter ? "\033[7m" : "");
		printf(i == current ? "> " : "  ");
		write_fit(files[i], cols - 2);
		printf("\033[0m%s│\033[0m ", on_splitter ? "\033[7m" : "");
		write_fit(lines[current][i], TOTAL - cols);
		printf("\r\n");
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

static void resize(int to)
{
	split = to < LEAST ? LEAST : to > MOST ? MOST : to;
}

static void press(const char *key)
{
	if (strcmp(key, "\t") == 0 || strcmp(key, "\033[Z") == 0) { /* Tab and Shift+Tab */
		on_splitter = !on_splitter;
	} else if (on_splitter) {
		if (strcmp(key, "\033[D") == 0)
			resize(split - STEP); /* Left */
		else if (strcmp(key, "\033[C") == 0)
			resize(split + STEP); /* Right */
		else if (strcmp(key, "\033[H") == 0)
			resize(LEAST); /* Home */
		else if (strcmp(key, "\033[F") == 0)
			resize(MOST); /* End */
	} else if (strcmp(key, "\033[A") == 0) { /* Up */
		if (current > 0)
			current--;
	} else if (strcmp(key, "\033[B") == 0) { /* Down */
		if (current < FILES - 1)
			current++;
	}
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i;

	(void)user;
	if (action->name == OSC508_ACTION_INCREMENT)
		resize(split + STEP);
	else if (action->name == OSC508_ACTION_DECREMENT)
		resize(split - STEP);
	for (i = 0; i < FILES; i++)
		if (strcmp(files[i], action->key) == 0)
			current = i;
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	settings.name = "notes";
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
		press(input);
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
