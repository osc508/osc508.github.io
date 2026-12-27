#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

/* The fields and then the buttons, in the order that Tab moves through them. */
enum { STREET, CITY, STATE, ZIP, INSTRUCTIONS, VERIFY, ADD, CANCEL, STOPS };
enum { FIELDS = VERIFY, WIDTH = 30 /* of a field */ };
static const struct { const char *key, *label; int col, row; } stops[STOPS + 1] = {
	{ "street", "Street", 26, 5 },
	{ "city", "City", 26, 6 },
	{ "state", "State", 26, 7 },
	{ "zip", "Zip", 26, 8 },
	{ "instructions", "Special instructions", 26, 9 },
	{ "verify", "Verify Address", 19, 13 },
	{ "add", "Add", 38, 13 },
	{ "cancel", "Cancel", 46, 13 },
	{ "open", "Add Delivery Address", 0, 2 }, /* opens the dialog */
};
enum { OPEN = STOPS };
#define HINT_1 "For example, gate code or other information"
#define HINT_2 "to help the driver find you"

static struct osc508_client *client;
static char address[128] = "No delivery address";
static int opened;
static int focus = OPEN;
static char values[FIELDS][WIDTH];
static int caret; /* in the field that has the focus */
static const char *status = "";

static void add_field(struct osc508_tree *tree, struct osc508_element *parent, int i)
{
	struct osc508_element *field;

	field = osc508_add(tree, parent, OSC508_ROLE_TEXTBOX, stops[i].key);
	field->label = stops[i].label;
	field->value = values[i];
	field->actions = OSC508_ACTION_FOCUS;
	osc508_set_bounds(field, stops[i].col, stops[i].row, WIDTH, 1);
	if (i == INSTRUCTIONS)
		field->described_by[0] = "hint";
	if (i == focus)
		osc508_set_selection(field, caret, caret);
}

static void add_button(struct osc508_tree *tree, struct osc508_element *parent, int i)
{
	struct osc508_element *button;

	button = osc508_add(tree, parent, OSC508_ROLE_BUTTON, stops[i].key);
	button->label = stops[i].label;
	button->actions = OSC508_ACTION_CLICK;
	osc508_set_bounds(button, stops[i].col, stops[i].row,
			  (int)strlen(stops[i].label) + 4, 1);
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *dialog, *text;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Checkout";

	if (opened) {
		/* Only the dialog, and not what's behind it. */
		dialog = osc508_add(tree, root, OSC508_ROLE_DIALOG, "dialog");
		dialog->label = "Add Delivery Address";
		dialog->actions = OSC508_ACTION_DISMISS;
		osc508_set_bounds(dialog, 2, 4, 56, 11);
		for (i = 0; i < FIELDS; i++)
			add_field(tree, dialog, i);
		text = osc508_add(tree, dialog, OSC508_ROLE_TEXT, "hint");
		text->label = HINT_1 " " HINT_2;
		osc508_set_bounds(text, 13, 10, 43, 2);
		osc508_add(tree, dialog, OSC508_ROLE_STATUS, "status")->value = status;
		for (i = FIELDS; i < STOPS; i++)
			add_button(tree, dialog, i);
	} else {
		text = osc508_add(tree, root, OSC508_ROLE_TEXT, "address");
		text->label = address;
		osc508_set_bounds(text, 0, 0, (int)strlen(address), 1);
		add_button(tree, root, OPEN);
	}
	tree->focus = stops[focus].key;
}

static void draw_at(int col, int row, const char *text)
{
	printf("\033[%d;%dH%s", row + 1, col + 1, text);
}

static void draw_button(int i)
{
	draw_at(stops[i].col, stops[i].row, i == focus ? "\033[7m" : "");
	printf("[ %s ]\033[0m", stops[i].label);
}

static void draw(void)
{
	int i, row;

	printf("\033[?25l\033[H\033[J%s", address);
	draw_button(OPEN);
	if (opened) {
		draw_at(2, 4, "┌─ Add Delivery Address ");
		for (i = 0; i < 31; i++)
			fputs("─", stdout);
		fputs("┐", stdout);
		for (row = 5; row < 14; row++) {
			draw_at(2, row, "│");
			draw_at(57, row, "│");
		}
		draw_at(2, 14, "└");
		for (i = 0; i < 54; i++)
			fputs("─", stdout);
		fputs("┘", stdout);
		for (i = 0; i < FIELDS; i++) {
			draw_at(25 - (int)strlen(stops[i].label) - 1, stops[i].row, stops[i].label);
			printf(": \033[4m%-*s\033[0m", WIDTH, values[i]);
		}
		draw_at(13, 10, HINT_1);
		draw_at(13, 11, HINT_2);
		draw_at(26, 12, status);
		for (i = FIELDS; i < STOPS; i++)
			draw_button(i);
		if (focus < FIELDS)
			draw_at(26 + caret, stops[focus].row, "\033[?25h"); /* shows the cursor */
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

static void click(int i)
{
	if (i == VERIFY) {
		/* A real program would look the address up. */
		int complete = *values[STREET] && *values[CITY] && *values[STATE] && *values[ZIP];
		status = complete ? "Address verified" : "Address incomplete";
	} else if (i == OPEN) {
		opened = 1;
		memset(values, 0, sizeof values);
		status = "";
		move_to(STREET);
	} else if (i == ADD || i == CANCEL) {
		if (i == ADD)
			snprintf(address, sizeof address, "Delivery address: %s, %s",
				 values[STREET], values[CITY]);
		opened = 0;
		move_to(OPEN); /* back to the button that opened the dialog */
	}
}

static void press(const char *key)
{
	char *text;
	size_t length;

	if (opened && strcmp(key, "\033") == 0) { /* Escape */
		click(CANCEL);
		return;
	}
	if (opened && strcmp(key, "\t") == 0) { /* Tab */
		move_to((focus + 1) % STOPS);
		return;
	}
	if (opened && strcmp(key, "\033[Z") == 0) { /* Shift+Tab */
		move_to((focus + STOPS - 1) % STOPS);
		return;
	}
	if (focus >= FIELDS) {
		if (strcmp(key, " ") == 0 || strcmp(key, "\r") == 0) /* Space and Enter */
			click(focus);
		return;
	}

	text = values[focus];
	length = strlen(text);
	if (strcmp(key, "\033[D") == 0) { /* Left */
		if (caret > 0)
			caret--;
	} else if (strcmp(key, "\033[C") == 0) { /* Right */
		if (text[caret])
			caret++;
	} else if (strcmp(key, "\177") == 0) { /* Backspace */
		if (caret > 0) {
			memmove(text + caret - 1, text + caret, length - (size_t)caret + 1);
			caret--;
			status = "";
		}
	} else if (key[0] >= ' ' && key[0] <= '~' && length < WIDTH - 1) {
		memmove(text + caret + 1, text + caret, length - (size_t)caret + 1);
		text[caret++] = key[0];
		status = "";
	}
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i;

	(void)user;
	if (action->name == OSC508_ACTION_DISMISS) {
		click(CANCEL);
		return;
	}
	for (i = 0; i <= OPEN; i++) {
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

	settings.name = "checkout";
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
