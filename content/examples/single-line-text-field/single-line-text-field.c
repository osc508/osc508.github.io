#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

enum { FIELD, COMMIT };
enum { LEFT = 9 /* where the field starts */, WIDTH = 40 /* of the field */ };

static struct osc508_client *client;
static int focus = FIELD;
static char value[WIDTH];
static int caret; /* in the field */
static char status[64];

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *field, *button;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "New commit";
	field = osc508_add(tree, root, OSC508_ROLE_TEXTBOX, "summary");
	field->label = "Summary";
	field->value = value;
	field->actions = OSC508_ACTION_FOCUS;
	osc508_set_bounds(field, LEFT, 0, WIDTH, 1);
	if (focus == FIELD)
		osc508_set_selection(field, caret, caret);
	button = osc508_add(tree, root, OSC508_ROLE_BUTTON, "commit");
	button->label = "Commit";
	button->actions = OSC508_ACTION_CLICK;
	osc508_set_bounds(button, LEFT, 2, 10, 1);
	osc508_add(tree, root, OSC508_ROLE_STATUS, "status")->value = status;
	tree->focus = focus == FIELD ? "summary" : "commit";
}

static void draw_at(int col, int row, const char *text)
{
	printf("\033[%d;%dH%s", row + 1, col + 1, text);
}

static void draw(void)
{
	fputs("\033[?25l\033[H\033[J", stdout);
	draw_at(0, 0, "Summary:");
	draw_at(LEFT, 0, "\033[4m");
	printf("%-*s\033[0m", WIDTH, value);
	draw_at(LEFT, 2, focus == COMMIT ? "\033[7m" : "");
	fputs("[ Commit ]\033[0m", stdout);
	draw_at(LEFT, 4, status);
	if (focus == FIELD)
		draw_at(LEFT + caret, 0, "\033[?25h"); /* shows the cursor */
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

static void move_to(int i)
{
	focus = i;
	caret = (int)strlen(value);
}

/* Puts a character in at the caret, or removes the one before it if it's 0. */
static void edit(char character)
{
	char text[sizeof value + 1];
	int kept = character ? caret : caret - 1;

	if (kept < 0)
		return;
	memcpy(text, value, (size_t)kept);
	if (character)
		text[kept++] = character;
	strcpy(text + kept, value + caret);
	if (strlen(text) >= WIDTH)
		return;
	strcpy(value, text);
	caret = kept;
	*status = '\0';
}

static void commit(void)
{
	if (!*value) {
		strcpy(status, "Enter a summary first");
		return;
	}
	/* A real program would run Git. */
	snprintf(status, sizeof status, "Committed: %s", value);
	*value = '\0';
	caret = 0;
}

static void press(const char *key)
{
	if (strcmp(key, "\t") == 0 || strcmp(key, "\033[Z") == 0) { /* Tab and Shift+Tab */
		move_to(focus == FIELD ? COMMIT : FIELD);
	} else if (focus == COMMIT) {
		if (strcmp(key, " ") == 0 || strcmp(key, "\r") == 0) /* Space and Enter */
			commit();
	} else if (strcmp(key, "\033[D") == 0) { /* Left */
		if (caret > 0)
			caret--;
	} else if (strcmp(key, "\033[C") == 0) { /* Right */
		if (value[caret])
			caret++;
	} else if (strcmp(key, "\r") == 0) { /* Enter */
		commit();
	} else if (strcmp(key, "\177") == 0) { /* Backspace */
		edit('\0');
	} else if (key[0] >= ' ' && key[0] <= '~') {
		edit(key[0]);
	}
}

static void on_action(void *user, const struct osc508_action *action)
{
	(void)user;
	if (action->name == OSC508_ACTION_FOCUS)
		move_to(FIELD);
	else
		commit();
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t i, length;

	settings.name = "commit";
	settings.on_action = on_action;
	client = osc508_new(STDIN_FILENO, STDOUT_FILENO, &settings);
	if (!client || tcgetattr(STDIN_FILENO, &terminal) != 0)
		return 1;
	raw = terminal;
	cfmakeraw(&raw);
	tcsetattr(STDIN_FILENO, TCSANOW, &raw);
	fputs("\033[?1049h", stdout); /* the alternate screen */
	fflush(stdout);
	osc508_start(client);

	for (;;) {
		draw();
		length = read(STDIN_FILENO, input, sizeof input - 1);
		if (length <= 0)
			break;
		input[length] = '\0';
		if (osc508_feed(client, input, (size_t)length) == OSC508_INPUT_MESSAGE)
			continue; /* a message from the terminal */
		if (memchr(input, 3, (size_t)length))
			break; /* Ctrl+C */
		if (input[0] == '\033') {
			press(input);
		} else {
			for (i = 0; i < length; i++) {
				char key[2] = { input[i], '\0' };
				press(key);
			}
		}
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
