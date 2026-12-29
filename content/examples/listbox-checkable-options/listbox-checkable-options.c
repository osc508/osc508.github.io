#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define FILES 5

static const char *const files[FILES] = {
	"README.md", "package.json", "src/app.ts", "src/login.ts", "src/theme.ts",
};

static struct osc508_client *client;
static int checked[FILES] = { 0, 1 };
static int current;

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *listbox, *option;
	int i;

	listbox = osc508_add(tree, NULL, OSC508_ROLE_LISTBOX, "files");
	listbox->label = "Files to commit";
	for (i = 0; i < FILES; i++) {
		option = osc508_add(tree, listbox, OSC508_ROLE_OPTION, files[i]);
		option->label = files[i]; /* without the brackets around the x */
		option->selected = OSC508_BOOL(i == current); /* the option that the user is on */
		option->checked = OSC508_BOOL(checked[i]); /* whether its box is ticked */
		option->pos = i + 1;
		option->size = FILES;
		option->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(option, 0, i + 1, (int)strlen(files[i]) + 6, 1);
	}
	tree->focus = files[current];
}

static void draw(void)
{
	int i;

	printf("\033[H\033[JFiles to commit\r\n");
	for (i = 0; i < FILES; i++)
		printf("%s [%s] %s\r\n", i == current ? ">" : " ",
		       checked[i] ? "x" : " ", files[i]);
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
	for (i = 0; i < FILES; i++)
		if (strcmp(files[i], action->key) == 0)
			checked[i] = !checked[i];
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
		if (strcmp(input, " ") == 0)
			checked[current] = !checked[current];
		else if (strcmp(input, "\033[A") == 0 && current > 0)
			current--; /* Up */
		else if (strcmp(input, "\033[B") == 0 && current < FILES - 1)
			current++; /* Down */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
