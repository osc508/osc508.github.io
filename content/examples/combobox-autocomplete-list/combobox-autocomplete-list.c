#include <stdio.h>
#include <string.h>
#include <strings.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

static const char *const files[] = {
	"app.ts", "config.ts", "login.css", "login.test.ts", "login.ts",
	"package.json", "README.md", "tsconfig.json"
};
enum { FILES = sizeof files / sizeof files[0], MAX_TEXT = 19 };

static struct osc508_client *client;
static char text[MAX_TEXT + 1];
static int caret;
static int is_open;
static int current; /* the option that Enter chooses */
static int in_list; /* whether the user has moved to it with the arrow keys */

static int options(const char *shown[FILES]);
static const char *status(void);

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *combobox, *listbox, *option;
	const char *shown[FILES];
	int i, count = options(shown);

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "File finder";

	combobox = osc508_add(tree, root, OSC508_ROLE_COMBOBOX, "file");
	combobox->label = "File";
	combobox->value = text;
	osc508_set_selection(combobox, caret, caret);
	combobox->expanded = OSC508_BOOL(count > 0);
	osc508_set_bounds(combobox, 6, 0, 20, 1);
	tree->focus = "file";

	osc508_add(tree, root, OSC508_ROLE_STATUS, "status")->value = status();

	if (count == 0)
		return;
	combobox->controls[0] = "options";
	combobox->active_descendant = shown[current];
	if (in_list)
		tree->focus = shown[current];

	listbox = osc508_add(tree, root, OSC508_ROLE_LISTBOX, "options");
	listbox->label = "File";
	for (i = 0; i < count; i++) {
		option = osc508_add(tree, listbox, OSC508_ROLE_OPTION, shown[i]);
		option->label = shown[i];
		option->selected = OSC508_BOOL(i == current);
		option->pos = i + 1;
		option->size = count;
		option->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(option, 0, i + 2, 27, 1);
	}
}

/* Fills in the options that are showing, and returns how many there are. */
static int options(const char *shown[FILES])
{
	int i, count = 0;
	for (i = 0; i < FILES; i++)
		if (is_open && strncasecmp(files[i], text, strlen(text)) == 0)
			shown[count++] = files[i];
	return count;
}

static const char *status(void)
{
	static char line[32];
	const char *shown[FILES];
	int count = options(shown);
	if (!is_open)
		return "";
	if (count == 0)
		return "No matches";
	snprintf(line, sizeof line, count == 1 ? "%d match" : "%d matches", count);
	return line;
}

static void draw(void)
{
	const char *shown[FILES];
	int i, count = options(shown);
	printf("\033[H\033[JFile: %s\r\n%s", text, status());
	for (i = 0; i < count; i++)
		printf(i == current ? "\r\n\033[7m> %s\033[0m" : "\r\n  %s", shown[i]);
	printf("\033[1;%dH", 7 + caret);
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

static void choose(const char *file)
{
	snprintf(text, sizeof text, "%s", file);
	caret = (int)strlen(text);
	is_open = in_list = 0;
}

static void move(int step)
{
	const char *shown[FILES];
	int count = options(shown);
	if (count == 0) {
		is_open = 1;
		current = step == 1 ? -1 : 0;
		count = options(shown);
	}
	if (count > 0) {
		current = (current + step + count) % count;
		in_list = 1;
	}
}

static void edited(void)
{
	is_open = text[0] != '\0';
	current = 0;
}

static void press(const char *key)
{
	const char *shown[FILES];
	int count = options(shown);
	size_t length = strlen(text);

	if (strcmp(key, "\033[B") == 0) { /* Down */
		move(1);
		return;
	}
	if (strcmp(key, "\033[A") == 0) { /* Up */
		move(-1);
		return;
	}

	in_list = 0; /* every other key goes back to the field */
	if (strcmp(key, "\r") == 0) { /* Enter */
		if (count > 0)
			choose(shown[current]);
	} else if (strcmp(key, "\033") == 0) { /* Escape */
		if (count > 0) {
			is_open = 0;
		} else {
			text[0] = '\0';
			caret = 0;
			edited();
		}
	} else if (strcmp(key, "\033[D") == 0) { /* Left */
		if (caret > 0)
			caret--;
	} else if (strcmp(key, "\033[C") == 0) { /* Right */
		if (text[caret])
			caret++;
	} else if (strcmp(key, "\177") == 0) { /* Backspace */
		if (caret > 0) {
			memmove(text + caret - 1, text + caret, length - (size_t)caret + 1);
			caret--;
			edited();
		}
	} else if (key[0] >= ' ' && key[0] <= '~' && length < MAX_TEXT) {
		memmove(text + caret + 1, text + caret, length - (size_t)caret + 1);
		text[caret++] = key[0];
		edited();
	}
}

static void on_action(void *user, const struct osc508_action *action)
{
	(void)user;
	choose(action->key);
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t i, length;

	settings.name = "file";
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
	fputs("\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
