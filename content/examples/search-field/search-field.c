#include <stdio.h>
#include <string.h>
#include <strings.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

static const char *const notes[] = {
	"Book list",
	"Bread recipe",
	"Budget for May",
	"Garden plan",
	"Holiday packing list",
	"Meeting with Sam",
	"Packing for Oslo",
	"Piano practice",
};
enum { NOTES = sizeof notes / sizeof notes[0] };
enum { LEFT = 8 /* where the field starts */, WIDTH = 24 /* of the field */ };

static struct osc508_client *client;
static char text[WIDTH];
static int caret; /* in the field */
static int in_list; /* whether the focus is in the list instead of the field */
static int current; /* the note that the focus is on there */
static const char *opened;

/* Finds the notes that have the text in their name, and returns how many there are. */
static int matches(const char *shown[NOTES])
{
	size_t length = strlen(text);
	const char *start;
	int i, count = 0;

	for (i = 0; i < NOTES; i++) {
		for (start = notes[i]; strlen(start) >= length; start++) {
			if (strncasecmp(start, text, length) == 0) {
				shown[count++] = notes[i];
				break;
			}
		}
	}
	return count;
}

static const char *status(void)
{
	static char line[64];
	const char *shown[NOTES];
	int count = matches(shown);

	if (opened)
		snprintf(line, sizeof line, "Opened %s", opened);
	else if (count == 0)
		return "No notes";
	else
		snprintf(line, sizeof line, count == 1 ? "%d note" : "%d notes", count);
	return line;
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *field, *list, *option;
	const char *shown[NOTES];
	int i, count = matches(shown);

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Notebook";
	field = osc508_add(tree, root, OSC508_ROLE_SEARCHBOX, "search");
	field->label = "Search";
	field->value = text;
	field->actions = OSC508_ACTION_FOCUS;
	osc508_set_bounds(field, LEFT, 0, WIDTH, 1);
	if (!in_list)
		osc508_set_selection(field, caret, caret);
	osc508_add(tree, root, OSC508_ROLE_STATUS, "status")->value = status();
	tree->focus = in_list ? shown[current] : "search";

	if (count == 0)
		return;
	field->controls[0] = "notes";
	list = osc508_add(tree, root, OSC508_ROLE_LISTBOX, "notes");
	list->label = "Notes";
	for (i = 0; i < count; i++) {
		option = osc508_add(tree, list, OSC508_ROLE_OPTION, shown[i]);
		option->label = shown[i];
		option->selected = OSC508_BOOL(in_list && i == current);
		option->pos = i + 1;
		option->size = count;
		option->actions = OSC508_ACTION_CLICK;
		osc508_set_bounds(option, 0, i + 3, LEFT + WIDTH, 1);
	}
}

static void draw(void)
{
	const char *shown[NOTES];
	int i, count = matches(shown);

	printf("\033[H\033[JSearch: \033[4m%-*s\033[0m\r\n%s\r\n", WIDTH, text, status());
	for (i = 0; i < count; i++)
		printf(in_list && i == current ? "\r\n\033[7m> %s\033[0m" : "\r\n  %s", shown[i]);
	/* Leaves the cursor where the focus is. */
	if (in_list)
		printf("\033[%d;1H", current + 4);
	else
		printf("\033[1;%dH", LEFT + caret + 1);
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

static void edited(void)
{
	current = 0;
	opened = NULL;
}

static void press_in_list(const char *key)
{
	const char *shown[NOTES];
	int count = matches(shown);

	if (strcmp(key, "\033[A") == 0) { /* Up */
		if (current > 0)
			current--;
	} else if (strcmp(key, "\033[B") == 0) { /* Down */
		if (current < count - 1)
			current++;
	} else if (strcmp(key, "\r") == 0) { /* Enter */
		opened = shown[current];
	} else if (strcmp(key, "\t") == 0 || strcmp(key, "\033[Z") == 0 ||
		   strcmp(key, "\033") == 0 || strcmp(key, "/") == 0) {
		in_list = 0; /* Tab, Shift+Tab, Escape */
	}
}

static void press_in_field(const char *key)
{
	const char *shown[NOTES];
	size_t length = strlen(text);

	if (strcmp(key, "\t") == 0 || strcmp(key, "\033[Z") == 0 || strcmp(key, "\033[B") == 0) {
		in_list = matches(shown) > 0; /* Tab, Shift+Tab and Down */
	} else if (strcmp(key, "\033") == 0) { /* Escape */
		*text = '\0';
		caret = 0;
		edited();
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
	} else if (key[0] >= ' ' && key[0] <= '~' && length + 1 < WIDTH) {
		memmove(text + caret + 1, text + caret, length - (size_t)caret + 1);
		text[caret++] = key[0];
		edited();
	}
}

static void press(const char *key)
{
	if (in_list)
		press_in_list(key);
	else
		press_in_field(key);
}

static void on_action(void *user, const struct osc508_action *action)
{
	const char *shown[NOTES];
	int i, count = matches(shown);

	(void)user;
	in_list = action->name == OSC508_ACTION_CLICK;
	for (i = 0; i < count; i++) {
		if (in_list && strcmp(shown[i], action->key) == 0) {
			current = i;
			opened = shown[i];
		}
	}
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t i, length;

	settings.name = "notebook";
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
