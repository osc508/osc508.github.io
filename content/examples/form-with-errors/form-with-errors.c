#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

/* The fields come first, so that they're also places in the array below. */
enum { SERVER, PASSWORD, PROXY, FIELDS, USE_PROXY = FIELDS, CONNECT };
enum { LEFT = 22 /* where the fields start */, WIDTH = 30 /* of a field */ };

static struct field {
	int row;
	const char *error;
	char value[WIDTH];
	unsigned invalid : 1;
} fields[FIELDS] = {
	{ .row = 0, .error = "Enter a server" },
	{ .row = 2, .error = "Enter a password" },
	{ .row = 4, .error = "Enter a proxy server" },
};
static const char *const keys[] = { "server", "password", "proxy", "use-proxy", "connect" };

static struct osc508_client *client;
static int focus = SERVER;
static int caret; /* in the field with the focus */
static int use_proxy;
static char status[64];

static int enabled(int i)
{
	return i != PROXY || use_proxy;
}

static struct osc508_element *add_field(struct osc508_tree *tree, struct osc508_element *root,
					int i)
{
	struct osc508_element *element = osc508_add(tree, root, OSC508_ROLE_TEXTBOX, keys[i]);

	element->invalid = fields[i].invalid;
	if (fields[i].invalid)
		element->description = fields[i].error;
	if (enabled(i))
		element->actions = OSC508_ACTION_FOCUS;
	osc508_set_bounds(element, LEFT, fields[i].row, WIDTH, 1);
	if (i == PASSWORD)
		return element; /* a password never leaves the program */
	element->value = fields[i].value;
	if (i == focus)
		osc508_set_selection(element, caret, caret);
	return element;
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *field, *checkbox, *button;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "New connection";
	field = add_field(tree, root, SERVER);
	field->label = "Server";
	field->required = 1;
	field = add_field(tree, root, PASSWORD);
	field->label = "Password";
	field->required = 1;
	field->secret = 1;
	checkbox = osc508_add(tree, root, OSC508_ROLE_CHECKBOX, "use-proxy");
	checkbox->label = "Proxy server";
	checkbox->checked = OSC508_BOOL(use_proxy);
	checkbox->actions = OSC508_ACTION_CLICK;
	osc508_set_bounds(checkbox, 0, fields[PROXY].row, 16, 1);
	field = add_field(tree, root, PROXY);
	field->labelled_by[0] = "use-proxy";
	field->disabled = !use_proxy;
	button = osc508_add(tree, root, OSC508_ROLE_BUTTON, "connect");
	button->label = "Connect";
	button->actions = OSC508_ACTION_CLICK;
	osc508_set_bounds(button, LEFT, 6, 11, 1);
	osc508_add(tree, root, OSC508_ROLE_STATUS, "status")->value = status;
	tree->focus = keys[focus];
}

static void draw_at(int col, int row, const char *text)
{
	printf("\033[%d;%dH%s", row + 1, col + 1, text);
}

static void draw(void)
{
	int i;

	fputs("\033[?25l\033[H\033[J", stdout);
	draw_at(0, fields[SERVER].row, "Server (required):");
	draw_at(0, fields[PASSWORD].row, "Password (required):");
	draw_at(0, fields[PROXY].row, focus == USE_PROXY ? "\033[7m" : "");
	printf("[%c] Proxy server\033[0m", use_proxy ? 'x' : ' ');
	for (i = 0; i < FIELDS; i++) {
		char text[WIDTH];
		strcpy(text, fields[i].value);
		if (i == PASSWORD)
			memset(text, '*', strlen(text));
		draw_at(LEFT, fields[i].row, enabled(i) ? "\033[4m" : "\033[2;4m");
		printf("%-*s\033[0m", WIDTH, text);
		if (fields[i].invalid)
			draw_at(LEFT, fields[i].row + 1, fields[i].error);
	}
	draw_at(LEFT, 6, focus == CONNECT ? "\033[7m" : "");
	fputs("[ Connect ]\033[0m", stdout);
	draw_at(LEFT, 8, status);
	if (focus < FIELDS)
		draw_at(LEFT + caret, fields[focus].row, "\033[?25h"); /* shows the cursor */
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
	caret = i < FIELDS ? (int)strlen(fields[i].value) : 0;
}

/* Moves to the next or the previous control, and skips a disabled one. */
static void move(int step)
{
	static const int order[] = { SERVER, PASSWORD, USE_PROXY, PROXY, CONNECT };
	int count = sizeof order / sizeof *order, i = 0;

	while (order[i] != focus)
		i++;
	do
		i = (i + step + count) % count;
	while (!enabled(order[i]));
	move_to(order[i]);
}

/* Puts a character in at the caret, or removes the one before it if it's 0. */
static void edit(struct field *field, char character)
{
	char text[WIDTH + 1];
	int kept = character ? caret : caret - 1;

	if (kept < 0)
		return;
	memcpy(text, field->value, (size_t)kept);
	if (character)
		text[kept++] = character;
	strcpy(text + kept, field->value + caret);
	if (strlen(text) >= WIDTH)
		return;
	strcpy(field->value, text);
	field->invalid = 0;
	caret = kept;
	*status = '\0';
}

static void connect_to_server(void)
{
	int i, invalid = 0;

	for (i = FIELDS - 1; i >= 0; i--) {
		fields[i].invalid = enabled(i) && !*fields[i].value;
		if (fields[i].invalid) {
			invalid++;
			move_to(i); /* ends on the first */
		}
	}
	if (invalid)
		snprintf(status, sizeof status, "Not connected: %d to fix", invalid);
	else /* A real program would connect to the server. */
		snprintf(status, sizeof status, "Connected to %s", fields[SERVER].value);
}

/* Presses the check box or the button. */
static void click(int i)
{
	if (i == CONNECT) {
		connect_to_server();
		return;
	}
	use_proxy = !use_proxy;
	fields[PROXY].invalid = 0;
	*status = '\0';
}

/* Handles a key in a field. */
static void type_in(struct field *field, const char *key)
{
	if (strcmp(key, "\033[D") == 0) { /* Left */
		if (caret > 0)
			caret--;
	} else if (strcmp(key, "\033[C") == 0) { /* Right */
		if (field->value[caret])
			caret++;
	} else if (strcmp(key, "\177") == 0) { /* Backspace */
		edit(field, '\0');
	} else if (key[0] >= ' ' && key[0] <= '~') {
		edit(field, key[0]);
	}
}

static void press(const char *key)
{
	if (strcmp(key, "\t") == 0) {
		move(1);
	} else if (strcmp(key, "\033[Z") == 0) { /* Shift+Tab */
		move(-1);
	} else if (focus >= FIELDS) {
		if (strcmp(key, " ") == 0 || strcmp(key, "\r") == 0) /* Space and Enter */
			click(focus);
	} else if (strcmp(key, "\r") == 0) { /* Enter */
		connect_to_server();
	} else {
		type_in(&fields[focus], key);
	}
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i = 0;

	(void)user;
	while (strcmp(keys[i], action->key) != 0)
		i++;
	move_to(i);
	if (action->name == OSC508_ACTION_CLICK)
		click(i);
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t i, length;

	settings.name = "connect";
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
