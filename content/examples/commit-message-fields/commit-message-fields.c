#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

/* The fields and then the button, in the order that Tab moves through them. */
enum { SUMMARY, DESCRIPTION, COMMIT, STOPS };
enum { FIELDS = COMMIT };
enum { LEFT = 13 /* where the fields start */, WIDTH = 40 /* of a field */ };
static const struct { const char *key, *label; int row, rows; } stops[STOPS] = {
	{ "summary", "Summary", 0, 1 },
	{ "description", "Description", 2, 4 },
	{ "commit", "Commit", 7, 1 },
};

static struct osc508_client *client;
static int focus = SUMMARY;
static char values[FIELDS][4 * WIDTH];
static int caret; /* in the field that has the focus */
static char status[64];

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *element;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "New commit";

	for (i = 0; i < FIELDS; i++) {
		element = osc508_add(tree, root, OSC508_ROLE_TEXTBOX, stops[i].key);
		element->label = stops[i].label;
		element->value = values[i];
		element->actions = OSC508_ACTION_FOCUS;
		osc508_set_bounds(element, LEFT, stops[i].row, WIDTH, stops[i].rows);
		if (i == DESCRIPTION) {
			element->multiline = 1;
			element->placeholder = "Optional";
		}
		if (i == focus)
			osc508_set_selection(element, caret, caret);
	}
	element = osc508_add(tree, root, OSC508_ROLE_BUTTON, stops[COMMIT].key);
	element->label = stops[COMMIT].label;
	element->actions = OSC508_ACTION_CLICK;
	osc508_set_bounds(element, LEFT, stops[COMMIT].row, 10, 1);
	osc508_add(tree, root, OSC508_ROLE_STATUS, "status")->value = status;
	tree->focus = stops[focus].key;
}

/* Finds the line that the caret is on, and how far along it. */
static void position(int *line, int *col)
{
	int i;

	*line = *col = 0;
	for (i = 0; i < caret; i++) {
		(*col)++;
		if (values[focus][i] == '\n') {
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
	int i, row, line, col;

	fputs("\033[?25l\033[H\033[J", stdout);
	for (i = 0; i < FIELDS; i++) {
		const char *text = values[i];

		draw_at(0, stops[i].row, stops[i].label);
		fputs(":", stdout);
		for (row = 0; row < stops[i].rows; row++) {
			int length = (int)strcspn(text, "\n");

			draw_at(LEFT, stops[i].row + row, "\033[4m");
			printf("%-*.*s\033[0m", WIDTH, length, text);
			text += length;
			if (*text)
				text++;
		}
	}
	if (!*values[DESCRIPTION])
		draw_at(LEFT, stops[DESCRIPTION].row, "\033[2;4mOptional\033[0m");
	draw_at(LEFT, stops[COMMIT].row, focus == COMMIT ? "\033[7m" : "");
	fputs("[ Commit ]\033[0m", stdout);
	draw_at(LEFT, 9, status);
	if (focus < FIELDS) {
		position(&line, &col);
		draw_at(LEFT + col, stops[focus].row + line, "\033[?25h"); /* shows the cursor */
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
	caret = i < FIELDS ? (int)strlen(values[i]) : 0;
}

static void move_line(int step)
{
	const char *text = values[focus];
	int line, col, start = 0;

	position(&line, &col);
	line += step;
	if (line < 0)
		return;
	for (; line > 0; line--) {
		start += (int)strcspn(text + start, "\n");
		if (!text[start])
			return; /* there's no such line */
		start++;
	}
	line = (int)strcspn(text + start, "\n");
	caret = start + (col < line ? col : line);
}

/* Whether a field's text still fits in it. */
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
	char text[sizeof values[0] + 1];
	const char *old = values[focus];
	int kept = character ? caret : caret - 1;

	if (kept < 0)
		return;
	memcpy(text, old, (size_t)kept);
	if (character)
		text[kept++] = character;
	strcpy(text + kept, old + caret);
	if (!fits(text, stops[focus].rows))
		return;
	strcpy(values[focus], text);
	caret = kept;
	*status = '\0';
}

static void commit(void)
{
	if (!*values[SUMMARY]) {
		strcpy(status, "Enter a summary first");
		return;
	}
	/* A real program would run Git. */
	snprintf(status, sizeof status, "Committed: %.*s", WIDTH, values[SUMMARY]);
	memset(values, 0, sizeof values);
	caret = 0;
}

static void press(const char *key)
{
	if (strcmp(key, "\t") == 0) { /* Tab */
		move_to((focus + 1) % STOPS);
	} else if (strcmp(key, "\033[Z") == 0) { /* Shift+Tab */
		move_to((focus + STOPS - 1) % STOPS);
	} else if (focus == COMMIT) {
		if (strcmp(key, " ") == 0 || strcmp(key, "\r") == 0) /* Space and Enter */
			commit();
	} else if (strcmp(key, "\033[D") == 0) { /* Left */
		if (caret > 0)
			caret--;
	} else if (strcmp(key, "\033[C") == 0) { /* Right */
		if (values[focus][caret])
			caret++;
	} else if (strcmp(key, "\033[A") == 0) { /* Up */
		move_line(-1);
	} else if (strcmp(key, "\033[B") == 0) { /* Down */
		move_line(1);
	} else if (strcmp(key, "\r") == 0) { /* Enter */
		if (focus == SUMMARY)
			commit();
		else
			edit('\n');
	} else if (strcmp(key, "\177") == 0) { /* Backspace */
		edit('\0');
	} else if (key[0] >= ' ' && key[0] <= '~') {
		edit(key[0]);
	}
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i;

	(void)user;
	if (action->name != OSC508_ACTION_FOCUS) {
		commit();
		return;
	}
	for (i = 0; i < FIELDS; i++)
		if (strcmp(action->key, stops[i].key) == 0)
			move_to(i);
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
