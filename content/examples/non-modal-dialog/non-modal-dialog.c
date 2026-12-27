#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

/* The fields, the buttons and the note, in the order that Tab moves through them. */
enum { FIND, REPLACEMENT, NEXT, REPLACE, CLOSE, NOTE, STOPS };
enum { FIELDS = NEXT, FIELD_WIDTH = 30, NOTE_WIDTH = 56, NOTE_ROWS = 5 };
static const struct { const char *key, *label; int col, row; } stops[STOPS] = {
	{ "find", "Find", 16, 7 },
	{ "replacement", "Replace with", 16, 8 },
	{ "next", "Find Next", 13, 10 },
	{ "replace", "Replace", 27, 10 },
	{ "close", "Close", 39, 10 },
	{ "note", "Note", 0, 0 },
};

/* The text in the note or in a field. */
struct text {
	char value[1024];
	int anchor, caret; /* what's selected is between these */
};

static struct osc508_client *client;
static int opened;
static int focus = NOTE;
static struct text fields[FIELDS];
static struct text note = {
	"Boil the potatoes in the stock.\n"
	"Fry the leeks in butter.\n"
	"Add the leeks to the stock.\n"
	"Serve with bread.", 0, 0
};
static char status[1100];

static struct osc508_element *add_textbox(struct osc508_tree *tree,
					  struct osc508_element *parent, int i)
{
	struct text *text = i == NOTE ? &note : &fields[i];
	struct osc508_element *box;

	box = osc508_add(tree, parent, OSC508_ROLE_TEXTBOX, stops[i].key);
	box->label = stops[i].label;
	box->value = text->value;
	box->actions = OSC508_ACTION_FOCUS;
	if (i == NOTE || i == focus)
		osc508_set_selection(box, text->anchor, text->caret);
	return box;
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *dialog, *element;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Notes";

	/* The note is always here, also while the dialog is open. */
	element = add_textbox(tree, root, NOTE);
	element->multiline = 1;
	osc508_set_bounds(element, 0, 0, NOTE_WIDTH, NOTE_ROWS);

	if (opened) {
		dialog = osc508_add(tree, root, OSC508_ROLE_DIALOG, "dialog");
		dialog->label = "Find and Replace";
		dialog->actions = OSC508_ACTION_DISMISS;
		osc508_set_bounds(dialog, 0, 6, 56, 6);
		for (i = 0; i < FIELDS; i++) {
			element = add_textbox(tree, dialog, i);
			osc508_set_bounds(element, stops[i].col, stops[i].row, FIELD_WIDTH, 1);
		}
		osc508_add(tree, dialog, OSC508_ROLE_STATUS, "status")->value = status;
		for (i = FIELDS; i < NOTE; i++) {
			element = osc508_add(tree, dialog, OSC508_ROLE_BUTTON, stops[i].key);
			element->label = stops[i].label;
			element->actions = OSC508_ACTION_CLICK;
			osc508_set_bounds(element, stops[i].col, stops[i].row,
					  (int)strlen(stops[i].label) + 4, 1);
		}
	}
	tree->focus = stops[focus].key;
}

/* Where the selection starts and ends. */
static int start_of(const struct text *text)
{
	return text->anchor < text->caret ? text->anchor : text->caret;
}

static int end_of(const struct text *text)
{
	return text->anchor > text->caret ? text->anchor : text->caret;
}

/* The row of a place in a text, and where the line it's on starts. */
static int row_of(const char *value, int offset, int *line)
{
	int i, row = 0;

	*line = 0;
	for (i = 0; i < offset; i++) {
		if (value[i] == '\n') {
			row++;
			*line = i + 1;
		}
	}
	return row;
}

static void draw_at(int col, int row, const char *text)
{
	printf("\033[%d;%dH%s", row + 1, col + 1, text);
}

static void draw(void)
{
	int i, line, row;

	fputs("\033[?25l\033[H\033[J", stdout);
	for (i = 0; note.value[i]; i++) {
		if (i == start_of(&note) && i < end_of(&note))
			fputs("\033[7m", stdout);
		if (i == end_of(&note))
			fputs("\033[0m", stdout);
		if (note.value[i] == '\n')
			putchar('\r');
		putchar(note.value[i]);
	}
	fputs("\033[0m", stdout);
	if (opened) {
		draw_at(0, 6, "┌─ Find and Replace ");
		for (i = 0; i < 35; i++)
			fputs("─", stdout);
		fputs("┐", stdout);
		for (row = 7; row < 11; row++) {
			draw_at(0, row, "│");
			draw_at(55, row, "│");
		}
		draw_at(0, 11, "└");
		for (i = 0; i < 54; i++)
			fputs("─", stdout);
		fputs("┘", stdout);
		for (i = 0; i < FIELDS; i++) {
			draw_at(15 - (int)strlen(stops[i].label) - 1, stops[i].row, stops[i].label);
			printf(": \033[4m%-*s\033[0m", FIELD_WIDTH, fields[i].value);
		}
		draw_at(2, 9, status);
		for (i = FIELDS; i < NOTE; i++) {
			draw_at(stops[i].col, stops[i].row, i == focus ? "\033[7m" : "");
			printf("[ %s ]\033[0m", stops[i].label);
		}
	} else {
		draw_at(0, 6, "Ctrl+F: Find and Replace");
	}
	if (focus == NOTE) {
		row = row_of(note.value, note.caret, &line);
		draw_at(note.caret - line, row, "\033[?25h"); /* shows the cursor */
	} else if (focus < FIELDS) {
		draw_at(16 + fields[focus].caret, stops[focus].row, "\033[?25h");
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
}

static void replace_selection(struct text *text, const char *replacement)
{
	int start = start_of(text), end = end_of(text);
	size_t added = strlen(replacement), rest = strlen(text->value + end) + 1;

	if ((size_t)start + added + rest > sizeof text->value)
		return;
	memmove(text->value + start + added, text->value + end, rest);
	memcpy(text->value + start, replacement, added);
	text->anchor = text->caret = start + (int)added;
}

/* Selects the next match in the note, and says so in the status. */
static void find_next(const char *prefix)
{
	const char *find = fields[FIND].value;
	const char *found = strstr(note.value + end_of(&note), find);
	int line, row;

	if (!found)
		found = strstr(note.value, find); /* from the top again */
	if (!*find || !found) {
		snprintf(status, sizeof status, "%sNo matches", prefix);
		return;
	}
	note.anchor = (int)(found - note.value);
	note.caret = note.anchor + (int)strlen(find);
	row = row_of(note.value, note.anchor, &line);
	snprintf(status, sizeof status, "%sLine %d: %.*s", prefix, row + 1,
		 (int)strcspn(note.value + line, "\n"), note.value + line);
}

static void click(int i)
{
	if (i == NEXT) {
		find_next("");
	} else if (i == REPLACE) {
		const char *find = fields[FIND].value;
		size_t length = (size_t)(end_of(&note) - start_of(&note));

		if (length > 0 && length == strlen(find) &&
		    strncmp(note.value + start_of(&note), find, length) == 0) {
			replace_selection(&note, fields[REPLACEMENT].value);
			find_next("Replaced. ");
		} else {
			find_next("");
		}
	} else if (i == CLOSE) {
		opened = 0;
		move_to(NOTE);
	}
}

/* Handles a key in the note or in a field. */
static void edit(struct text *text, const char *key)
{
	int line, row = row_of(text->value, text->caret, &line);
	int width = text == &note ? NOTE_WIDTH : FIELD_WIDTH;

	if (strcmp(key, "\033[D") == 0) { /* Left */
		text->anchor = text->caret = text->caret > 0 ? text->caret - 1 : 0;
	} else if (strcmp(key, "\033[C") == 0) { /* Right */
		if (text->value[text->caret])
			text->caret++;
		text->anchor = text->caret;
	} else if (strcmp(key, "\033[A") == 0 || strcmp(key, "\033[B") == 0) { /* Up and Down */
		int col = text->caret - line, length, to = line;

		if (key[2] == 'A' && row > 0) {
			row_of(text->value, line - 1, &to);
		} else if (key[2] == 'B' && strchr(text->value + line, '\n')) {
			to = line + (int)strcspn(text->value + line, "\n") + 1;
		} else {
			return;
		}
		length = (int)strcspn(text->value + to, "\n");
		text->anchor = text->caret = to + (col < length ? col : length);
	} else if (strcmp(key, "\177") == 0) { /* Backspace */
		if (text->anchor == text->caret && text->caret > 0)
			text->anchor--;
		replace_selection(text, "");
	} else if (strcmp(key, "\r") == 0) { /* Enter */
		if (row_of(text->value, (int)strlen(text->value), &line) < NOTE_ROWS - 1)
			replace_selection(text, "\n");
	} else if (key[0] >= ' ' && key[0] <= '~') {
		if ((int)strcspn(text->value + line, "\n") < width - 1)
			replace_selection(text, key);
	}
}

static void press(const char *key)
{
	if (strcmp(key, "\006") == 0) { /* Ctrl+F */
		opened = 1;
		status[0] = '\0';
		move_to(FIND);
	} else if (opened && strcmp(key, "\t") == 0) { /* Tab */
		move_to((focus + 1) % STOPS);
	} else if (opened && strcmp(key, "\033[Z") == 0) { /* Shift+Tab */
		move_to((focus + STOPS - 1) % STOPS);
	} else if (focus == NOTE) {
		edit(&note, key);
	} else if (strcmp(key, "\033") == 0) { /* Escape */
		click(CLOSE);
	} else if (focus < FIELDS) {
		if (strcmp(key, "\r") == 0) /* Enter */
			click(NEXT);
		else
			edit(&fields[focus], key);
	} else if (strcmp(key, " ") == 0 || strcmp(key, "\r") == 0) { /* Space and Enter */
		click(focus);
	}
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i;

	(void)user;
	if (action->name == OSC508_ACTION_DISMISS) {
		click(CLOSE);
		return;
	}
	for (i = 0; i < STOPS; i++) {
		if (strcmp(action->key, stops[i].key) != 0)
			continue;
		if (action->name == OSC508_ACTION_FOCUS)
			move_to(i);
		else
			click(i);
		return;
	}
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t i, length;

	settings.name = "notes";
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
