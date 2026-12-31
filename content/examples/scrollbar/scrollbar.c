#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

static const char *const rules[] = {
	"Welcome to the community garden.",
	"Each plot is 3 metres by 4.",
	"Plots are given out in March.",
	"Water your plot in the morning.",
	"The shed has tools for everybody.",
	"Clean the tools before you put them back.",
	"Compost goes in the green bin.",
	"Dogs have to stay on a lead.",
	"The gate closes at sunset.",
	"Bring your own gloves and seeds.",
	"Harvest day is in early September.",
	"Questions? Ask Kim at plot 7.",
};
enum {
	RULES = sizeof rules / sizeof rules[0],
	ROWS = 5, /* how many lines fit on the screen */
	WIDTH = 42,
	LAST = RULES - ROWS, /* the furthest that it scrolls */
};

static struct osc508_client *client;
static int top; /* the first line on the screen */
static int current; /* the line that the user is on */
static int on_scrollbar; /* whether the focus is there instead of in the text */

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	static char keys[ROWS][32], shown[64];
	struct osc508_element *root, *panel, *line, *scrollbar;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_REGION, "root");
	root->label = "Garden";
	panel = osc508_add(tree, root, OSC508_ROLE_GROUP, "rules");
	panel->label = "Rules";
	snprintf(shown, sizeof shown, "Lines %d to %d of %d", top + 1, top + ROWS, RULES);
	panel->description = shown;
	panel->actions = OSC508_ACTION_SCROLL_UP | OSC508_ACTION_SCROLL_DOWN;
	osc508_set_bounds(panel, 0, 0, WIDTH, ROWS);
	for (i = 0; i < ROWS; i++) {
		snprintf(keys[i], sizeof keys[i], "line %d", top + i + 1);
		line = osc508_add(tree, panel, OSC508_ROLE_TEXT, keys[i]);
		line->label = rules[top + i];
		osc508_set_bounds(line, 0, i, WIDTH, 1);
	}
	scrollbar = osc508_add(tree, root, OSC508_ROLE_SCROLLBAR, "scrollbar");
	scrollbar->label = "Rules";
	osc508_set_number(scrollbar, top, 0, LAST);
	osc508_set_step(scrollbar, 1);
	scrollbar->controls[0] = "rules";
	scrollbar->actions = OSC508_ACTION_INCREMENT | OSC508_ACTION_DECREMENT;
	osc508_set_bounds(scrollbar, WIDTH + 1, 0, 1, ROWS);
	tree->focus = on_scrollbar ? "scrollbar" : keys[current - top];
}

static void draw(void)
{
	int i, thumb = top * 3 / LAST; /* it's two rows high */

	printf("\033[H\033[J");
	for (i = 0; i < ROWS; i++) {
		printf("%s%-*s\033[0m ", !on_scrollbar && top + i == current ? "\033[7m" : "",
		       WIDTH, rules[top + i]);
		printf("%s%s\033[0m\r\n", on_scrollbar ? "\033[36m" : "",
		       i == thumb || i == thumb + 1 ? "█" : "│");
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

static int clamp(int number, int least, int most)
{
	return number > most ? most : number < least ? least : number;
}

/* Moves the focus this many lines, and scrolls if the new one isn't on the screen. */
static void move(int lines)
{
	current = clamp(current + lines, 0, RULES - 1);
	top = clamp(top, current - ROWS + 1, current);
}

/* Scrolls this many lines, and keeps the current line on the screen. */
static void scroll(int lines)
{
	top = clamp(top + lines, 0, LAST);
	current = clamp(current, top, top + ROWS - 1);
}

static void press(const char *key)
{
	void (*go)(int) = on_scrollbar ? scroll : move;

	if (strcmp(key, "\t") == 0 || strcmp(key, "\033[Z") == 0)
		on_scrollbar = !on_scrollbar; /* Tab and Shift+Tab */
	else if (strcmp(key, "\033[A") == 0)
		go(-1); /* Up */
	else if (strcmp(key, "\033[B") == 0)
		go(1); /* Down */
	else if (strcmp(key, "\033[5~") == 0)
		go(-ROWS); /* Page Up */
	else if (strcmp(key, "\033[6~") == 0)
		go(ROWS); /* Page Down */
	else if (strcmp(key, "\033[H") == 0)
		go(-RULES); /* Home */
	else if (strcmp(key, "\033[F") == 0)
		go(RULES); /* End */
}

static void on_action(void *user, const struct osc508_action *action)
{
	(void)user;
	if (action->name == OSC508_ACTION_SCROLL_UP)
		scroll(-ROWS);
	else if (action->name == OSC508_ACTION_SCROLL_DOWN)
		scroll(ROWS);
	else
		scroll(action->name == OSC508_ACTION_INCREMENT ? 1 : -1);
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	settings.name = "garden";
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
