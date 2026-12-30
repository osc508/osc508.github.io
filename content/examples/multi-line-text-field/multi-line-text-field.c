#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

enum { FIELD, COMMIT };
enum { LEFT = 13 /* where the field starts */, WIDTH = 40 /* of the field */, HEIGHT = 4 };

static struct osc508_client *client;
static int focus = FIELD;
static char value[HEIGHT * WIDTH];
static int caret; /* in the field */
static char status[64];

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *field, *button;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "New commit";
	field = osc508_add(tree, root, OSC508_ROLE_TEXTBOX, "description");
	field->label = "Description";
	field->multiline = 1;
	field->placeholder = "Optional";
	field->value = value;
	field->actions = OSC508_ACTION_FOCUS;
	osc508_set_bounds(field, LEFT, 0, WIDTH, HEIGHT);
	if (focus == FIELD)
		osc508_set_selection(field, caret, caret);
	button = osc508_add(tree, root, OSC508_ROLE_BUTTON, "commit");
	button->label = "Commit";
	button->actions = OSC508_ACTION_CLICK;
	osc508_set_bounds(button, LEFT, 5, 10, 1);
	osc508_add(tree, root, OSC508_ROLE_STATUS, "status")->value = status;
	tree->focus = focus == FIELD ? "description" : "commit";
}

/* Finds the line that the caret is on, and how far along it. */
static void position(int *line, int *col)
{
	int i;

	*line = *col = 0;
	for (i = 0; i < caret; i++) {
		(*col)++;
		if (value[i] == '\n') {
			(*line)++;
			*col = 0;
		}
	}
}

static void draw_at(int col, int row, const char *text)
{
	printf("\033[%d;%dH%s", row + 1, col + 1, text);
}

static void draw(void)
{
	const char *text = value;
	int row, line, col;

	fputs("\033[?25l\033[H\033[J", stdout);
	draw_at(0, 0, "Description:");
	for (row = 0; row < HEIGHT; row++) {
		int length = (int)strcspn(text, "\n");

		draw_at(LEFT, row, "\033[4m");
		printf("%-*.*s\033[0m", WIDTH, length, text);
		text += length;
		if (*text)
			text++;
	}
	if (!*value)
		draw_at(LEFT, 0, "\033[2;4mOptional\033[0m");
	draw_at(LEFT, 5, focus == COMMIT ? "\033[7m" : "");
	fputs("[ Commit ]\033[0m", stdout);
	draw_at(LEFT, 7, status);
	if (focus == FIELD) {
		position(&line, &col);
		draw_at(LEFT + col, line, "\033[?25h"); /* shows the cursor */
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

static void move_to(int i)
{
	focus = i;
	caret = (int)strlen(value);
}

static void move_line(int step)
{
	int line, col, start = 0;

	position(&line, &col);
	line += step;
	if (line < 0)
		return;
	for (; line > 0; line--) {
		start += (int)strcspn(value + start, "\n");
		if (!value[start])
			return; /* there's no such line */
		start++;
	}
	line = (int)strcspn(value + start, "\n");
	caret = start + (col < line ? col : line);
}

/* Whether the text still fits in the field. */
static int fits(const char *text, int rows)
{
	size_t length = strcspn(text, "\n");

	if (rows == 0 || length >= WIDTH)
		return 0;
	return !text[length] || fits(text + length + 1, rows - 1);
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
	if (!fits(text, HEIGHT))
		return;
	strcpy(value, text);
	caret = kept;
	*status = '\0';
}

static void commit(void)
{
	/* A real program would run Git. */
	snprintf(status, sizeof status, "Committed %s a description", *value ? "with" : "without");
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
	} else if (strcmp(key, "\033[A") == 0) { /* Up */
		move_line(-1);
	} else if (strcmp(key, "\033[B") == 0) { /* Down */
		move_line(1);
	} else if (strcmp(key, "\r") == 0) { /* Enter */
		edit('\n');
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
