#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define CUSTOMERS 5
#define COLUMNS 4

static const char *const columns[COLUMNS] = { "Name", "Email", "City", "Orders" };
static const int widths[COLUMNS] = { 11, 18, 8, 6 };
static const char *const customers[CUSTOMERS][COLUMNS] = {
	{ "Ada Berg", "ada@example.com", "Oslo", "12" },
	{ "Kim Lee", "kim@example.com", "Seoul", "3" },
	{ "Noor Khan", "noor@example.com", "Lahore", "27" },
	{ "Sam Cole", "sam@example.com", "Leeds", "8" },
	{ "Tove Lind", "tove@example.com", "Umea", "1" },
};

static struct osc508_client *client;
static int row; /* the current cell, without counting the headers */
static int col;
static char keys[CUSTOMERS][COLUMNS][32];

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *grid, *cells, *cell;
	int r, c, x;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Database viewer";
	grid = osc508_add(tree, root, OSC508_ROLE_GRID, "customers");
	grid->label = "Customers";
	grid->rows = CUSTOMERS + 1; /* with the headers */
	grid->cols = COLUMNS;
	cells = osc508_add(tree, grid, OSC508_ROLE_ROW, "headers");
	osc508_set_cell(cells, 0, -1);
	for (c = 0; c < COLUMNS; c++) {
		cell = osc508_add(tree, cells, OSC508_ROLE_COLUMNHEADER, columns[c]);
		cell->label = columns[c];
		osc508_set_cell(cell, 0, c);
	}
	for (r = 0; r < CUSTOMERS; r++) {
		cells = osc508_add(tree, grid, OSC508_ROLE_ROW, customers[r][0]);
		osc508_set_cell(cells, r + 1, -1); /* the headers are row 0 */
		for (c = 0, x = 2; c < COLUMNS; x += widths[c++]) {
			cell = osc508_add(tree, cells, c == 0 ? OSC508_ROLE_ROWHEADER : OSC508_ROLE_GRIDCELL,
					  keys[r][c]);
			cell->label = customers[r][c];
			cell->selected = OSC508_BOOL(r == row && c == col);
			cell->actions = OSC508_ACTION_CLICK;
			osc508_set_cell(cell, r + 1, c);
			osc508_set_bounds(cell, x, r + 2, widths[c], 1);
		}
	}
	tree->focus = keys[row][col];
}

static void line(const char *const *cells, int current)
{
	int c;

	printf("│ ");
	for (c = 0; c < COLUMNS; c++)
		printf(c == current ? "\033[7m%-*s\033[0m" : "%-*s", widths[c], cells[c]);
	printf(" │\r\n");
}

static void draw(void)
{
	int r;

	printf("\033[H\033[J┌─ Customers ─────────────────────────────────┐\r\n");
	line(columns, -1);
	for (r = 0; r < CUSTOMERS; r++)
		line(customers[r], r == row ? col : -1);
	printf("└─────────────────────────────────────────────┘\r\n");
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

static void move(int to_row, int to_col)
{
	row = to_row < 0 ? 0 : to_row >= CUSTOMERS ? CUSTOMERS - 1 : to_row;
	col = to_col < 0 ? 0 : to_col >= COLUMNS ? COLUMNS - 1 : to_col;
}

static void on_action(void *user, const struct osc508_action *action)
{
	int r, c;

	(void)user;
	for (r = 0; r < CUSTOMERS; r++)
		for (c = 0; c < COLUMNS; c++)
			if (strcmp(keys[r][c], action->key) == 0)
				move(r, c);
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;
	int r, c;

	for (r = 0; r < CUSTOMERS; r++)
		for (c = 0; c < COLUMNS; c++)
			snprintf(keys[r][c], sizeof keys[r][c], "%s %s", customers[r][0], columns[c]);

	settings.name = "customers";
	settings.on_action = on_action;
	client = osc508_new(STDIN_FILENO, STDOUT_FILENO, &settings);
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
			move(row - 1, col); /* Up */
		else if (strcmp(input, "\033[B") == 0)
			move(row + 1, col); /* Down */
		else if (strcmp(input, "\033[C") == 0)
			move(row, col + 1); /* Right */
		else if (strcmp(input, "\033[D") == 0)
			move(row, col - 1); /* Left */
		else if (strcmp(input, "\033[H") == 0)
			move(row, 0); /* Home */
		else if (strcmp(input, "\033[F") == 0)
			move(row, COLUMNS - 1); /* End */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
