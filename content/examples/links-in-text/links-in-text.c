#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define PAGES 3
#define LINKS 2

/* A link, with the text before and after it and the page that it opens. */
struct paragraph {
	const char *before, *link, *after;
	int opens;
};

static const struct page {
	const char *title;
	int links;
	struct paragraph paragraphs[LINKS];
} pages[PAGES] = {
	{ "Syncing Notes", 2, {
		{ "Notes sync every hour, and you can ", "work offline", " in between.", 1 },
		{ "If two devices changed a note, ", "choose a version", " to keep.", 2 },
	} },
	{ "Working Offline", 1, {
		{ "Once you're online, ", "sync your notes", " to send your changes.", 0 },
	} },
	{ "Choosing A Version", 1, {
		{ "Both versions stay until you ", "sync your notes", " again.", 0 },
	} },
};

static struct osc508_client *client;
static const struct page *page = &pages[0];
static int focus; /* 0 is the heading, 1 is the first link */

/* Adds an element for text on the screen. */
static struct osc508_element *add(struct osc508_tree *tree, struct osc508_element *parent,
				  enum osc508_role role, const char *text, int col, int row)
{
	struct osc508_element *element = osc508_add(tree, parent, role, text);

	element->label = text;
	osc508_set_bounds(element, col, row, (int)strlen(text), 1);
	return element;
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	static const char *const keys[LINKS] = { "row 2", "row 3" };
	struct osc508_element *root, *group;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_REGION, "help");
	root->label = "Help";
	add(tree, root, OSC508_ROLE_HEADING, page->title, 0, 0)->level = 1;
	for (i = 0; i < page->links; i++) {
		const struct paragraph *p = &page->paragraphs[i];
		int start = (int)strlen(p->before), end = start + (int)strlen(p->link);

		group = osc508_add(tree, root, OSC508_ROLE_PARAGRAPH, keys[i]);
		add(tree, group, OSC508_ROLE_TEXT, p->before, 0, i + 2);
		add(tree, group, OSC508_ROLE_LINK, p->link, start, i + 2)->actions = OSC508_ACTION_CLICK;
		add(tree, group, OSC508_ROLE_TEXT, p->after, end, i + 2);
	}
	tree->focus = focus ? page->paragraphs[focus - 1].link : page->title;
}

static void draw(void)
{
	int i;

	printf("\033[H\033[J\033[1m%s\033[0m\r\n\r\n", page->title);
	for (i = 0; i < page->links; i++) {
		const struct paragraph *p = &page->paragraphs[i];
		printf("%s%s%s\033[0m%s\r\n", p->before,
		       i + 1 == focus ? "\033[7m" : "\033[4m", p->link, p->after);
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

/* Opens the page that a link is for, and moves to its heading. */
static void follow(const char *link)
{
	int i;

	for (i = 0; i < page->links; i++) {
		if (strcmp(page->paragraphs[i].link, link) == 0) {
			page = &pages[page->paragraphs[i].opens];
			focus = 0;
			return;
		}
	}
}

static void on_action(void *user, const struct osc508_action *action)
{
	(void)user;
	follow(action->key);
}

int main(void)
{
	struct osc508_options config = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	config.name = "help";
	config.on_action = on_action;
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
		if (strcmp(input, "\r") == 0 && focus > 0)
			follow(page->paragraphs[focus - 1].link);
		else if (strcmp(input, "\t") == 0)
			focus = focus % page->links + 1;
		else if (strcmp(input, "\033[Z") == 0)
			focus = focus > 1 ? focus - 1 : page->links; /* Shift+Tab */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
