#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define BLOCKS 8
#define HEIGHT 12 /* how many rows fit on the screen */

/* Each part of the document, with the row that it starts on and how many it takes up. */
static const struct block {
	int row, rows;
	enum osc508_role role;
	const char *text;
} blocks[BLOCKS] = {
	{ 0, 1, OSC508_ROLE_HEADING, "Notes" },
	{ 2, 2, OSC508_ROLE_PARAGRAPH,
	  "Notes keeps your ideas in one place, and\nsyncs them between your devices." },
	{ 5, 1, OSC508_ROLE_HEADING, "Install" },
	{ 7, 2, OSC508_ROLE_CODE, "make install\nnotes login" },
	{ 10, 1, OSC508_ROLE_NOTE, "Your old notes aren't changed." },
	{ 12, 1, OSC508_ROLE_HEADING, "Syncing" },
	{ 14, 2, OSC508_ROLE_PARAGRAPH,
	  "Notes sync every hour, and you can work\noffline in between." },
	{ 17, 1, OSC508_ROLE_IMAGE, "A laptop and a phone, both connected to a server" },
};
static const char drawing[] = "[Laptop] <--> [Server] <--> [Phone]";

static struct osc508_client *client;
static int current;
static int top; /* the first block on the screen */

/* The row after a block. */
static int end(int i)
{
	return blocks[i].row + blocks[i].rows;
}

/* The last block that fits on the screen. */
static int last(void)
{
	int i = BLOCKS - 1;

	while (end(i) - blocks[top].row > HEIGHT)
		i--;
	return i;
}

/* Text on one line. Its line breaks are only there to fit the screen. */
static const char *joined(struct osc508_tree *tree, const char *text)
{
	const char *newline = strchr(text, '\n');

	if (!newline)
		return text;
	return osc508_text(tree, "%.*s %s", (int)(newline - text), text, newline + 1);
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *document, *element;
	int i, first = blocks[top].row;

	document = osc508_add(tree, NULL, OSC508_ROLE_DOCUMENT, "document");
	document->label = "README.md";
	document->description = osc508_text(tree, "Lines %d to %d of %d",
					    first + 1, end(last()), end(BLOCKS - 1));
	document->actions = OSC508_ACTION_SCROLL_UP | OSC508_ACTION_SCROLL_DOWN;
	osc508_set_bounds(document, 0, 0, 50, HEIGHT);
	for (i = top; i <= last(); i++) {
		const struct block *b = &blocks[i];

		element = osc508_add(tree, document, b->role, osc508_text(tree, "row %d", b->row));
		if (b->role == OSC508_ROLE_CODE)
			element->value = b->text; /* code keeps its line breaks */
		else
			element->label = joined(tree, b->text);
		if (b->role == OSC508_ROLE_HEADING)
			element->level = b->row == 0 ? 1 : 2;
		osc508_set_bounds(element, 0, b->row - first, 50, b->rows);
	}
	tree->focus = osc508_text(tree, "row %d", blocks[current].row);
}

static void draw(void)
{
	int i;

	printf("\033[H\033[J");
	for (i = top; i <= last(); i++) {
		const struct block *b = &blocks[i];
		const char *line = b->role == OSC508_ROLE_IMAGE ? drawing : b->text;
		const char *style = b->role == OSC508_ROLE_HEADING ? "\033[1m"
				  : b->role == OSC508_ROLE_CODE	   ? "\033[36m"
				  : b->role == OSC508_ROLE_NOTE	   ? "Note: "
								   : "";

		while (line) {
			const char *newline = strchr(line, '\n');
			int length = (int)(newline ? (size_t)(newline - line) : strlen(line));

			printf("%s %s%.*s\033[0m\r\n", i == current ? ">" : " ", style, length, line);
			line = newline ? newline + 1 : NULL;
		}
		printf("\r\n");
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

/* Moves to a block, and scrolls until all of it is on the screen. */
static void move(int to)
{
	current = to < 0 ? 0 : to >= BLOCKS ? BLOCKS - 1 : to;
	if (top > current)
		top = current;
	while (last() < current)
		top++;
}

/* Moves to the next or the previous heading, if there is one. */
static void move_to_heading(int step)
{
	int i;

	for (i = current + step; i >= 0 && i < BLOCKS; i += step) {
		if (blocks[i].role == OSC508_ROLE_HEADING) {
			move(i);
			return;
		}
	}
}

static void page_down(void)
{
	int next = last() + 1;

	if (next < BLOCKS)
		top = next;
	move(next);
}

static void page_up(void)
{
	int before = top > 0 ? top - 1 : 0;

	top = 0;
	while (last() < before)
		top++;
	current = top;
}

static void on_action(void *user, const struct osc508_action *action)
{
	(void)user;
	if (action->name == OSC508_ACTION_SCROLL_DOWN)
		page_down();
	else
		page_up();
}

int main(void)
{
	struct osc508_options config = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	config.name = "reader";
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
		if (strcmp(input, "\033[A") == 0)
			move(current - 1); /* Up */
		else if (strcmp(input, "\033[B") == 0)
			move(current + 1); /* Down */
		else if (strcmp(input, "\033[5~") == 0)
			page_up(); /* Page Up */
		else if (strcmp(input, "\033[6~") == 0)
			page_down(); /* Page Down */
		else if (strcmp(input, "\033[H") == 0)
			move(0); /* Home */
		else if (strcmp(input, "\033[F") == 0)
			move(BLOCKS - 1); /* End */
		else if (strcmp(input, "h") == 0)
			move_to_heading(1);
		else if (strcmp(input, "H") == 0)
			move_to_heading(-1);
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
