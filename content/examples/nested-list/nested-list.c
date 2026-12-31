#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define VERSIONS 2

/* A note, with the notes under it. The last one in an array has no text. */
struct note {
	const char *text;
	const struct note *notes;
};

/* The versions, with the newest one first. */
static const struct version {
	const char *name;
	const struct note *notes;
} versions[VERSIONS] = {
	{ "Version 2.1", (const struct note[]){
		{ "Search looks inside attachments", NULL },
		{ "Sync is faster", (const struct note[]){
			{ "Only changed notes are sent", NULL },
			{ "Photos wait for Wi-Fi", NULL },
			{ NULL, NULL },
		} },
		{ "Dark mode follows the system", NULL },
		{ NULL, NULL },
	} },
	{ "Version 2.0", (const struct note[]){
		{ "Notes can be pinned", NULL },
		{ "Notes can be exported", (const struct note[]){
			{ "As Markdown", NULL },
			{ "As PDF", NULL },
			{ NULL, NULL },
		} },
		{ NULL, NULL },
	} },
};

static struct osc508_client *client;
static int current;

/* Adds an element for text on the screen. */
static struct osc508_element *add(struct osc508_tree *tree, struct osc508_element *parent,
				  enum osc508_role role, const char *text, int col, int row)
{
	struct osc508_element *element = osc508_add(tree, parent, role, NULL);

	element->label = text;
	osc508_set_bounds(element, col, row, (int)strlen(text), 1);
	return element;
}

/* Adds a list of notes, from a row of the screen, and returns the row after it.
 * The notes under a note are a list inside its item. */
static int add_list(struct osc508_tree *tree, struct osc508_element *parent,
		    const struct note *notes, int col, int row)
{
	struct osc508_element *list = osc508_add(tree, parent, OSC508_ROLE_LIST, NULL), *item;
	int i, size = 0;

	while (notes[size].text)
		size++;
	for (i = 0; i < size; i++) {
		item = osc508_add(tree, list, OSC508_ROLE_LISTITEM, notes[i].text);
		item->pos = i + 1;
		item->size = size;
		add(tree, item, OSC508_ROLE_TEXT, notes[i].text, col, row++);
		if (notes[i].notes)
			row = add_list(tree, item, notes[i].notes, col + 2, row);
	}
	return row;
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	const struct version *version = &versions[current];
	struct osc508_element *root, *heading;

	root = osc508_add(tree, NULL, OSC508_ROLE_REGION, "notes");
	root->label = "Release Notes";
	heading = osc508_add(tree, root, OSC508_ROLE_HEADING, version->name);
	heading->label = version->name;
	heading->level = 1;
	osc508_set_bounds(heading, 0, 0, (int)strlen(version->name), 1);
	add_list(tree, root, version->notes, 2, 2);
	tree->focus = version->name;
}

static void draw_notes(const struct note *notes, int indent)
{
	for (; notes->text; notes++) {
		printf("%*s- %s\r\n", indent, "", notes->text);
		if (notes->notes)
			draw_notes(notes->notes, indent + 2);
	}
}

static void draw(void)
{
	printf("\033[H\033[J\033[1m%s\033[0m\r\n\r\n", versions[current].name);
	draw_notes(versions[current].notes, 0);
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

int main(void)
{
	struct osc508_options config = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	config.name = "release-notes";
	client = osc508_new(STDIN_FILENO, STDOUT_FILENO, &config);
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
		if (strcmp(input, "\033[C") == 0 && current < VERSIONS - 1)
			current++; /* Right */
		else if (strcmp(input, "\033[D") == 0 && current > 0)
			current--; /* Left */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
