#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define PROCESSES 8
#define COLUMNS 4
#define ROWS 5 /* how many processes fit on the screen */

static const char *const columns[COLUMNS] = { "Name", "PID", "CPU", "Memory" };
static const char *const processes[PROCESSES][COLUMNS] = {
	{ "node", "4812", "38.2%", "512 MB" },
	{ "postgres", "917", "12.5%", "264 MB" },
	{ "redis-server", "933", "4.1%", "38 MB" },
	{ "nginx", "1204", "2.7%", "19 MB" },
	{ "python3", "5530", "1.9%", "141 MB" },
	{ "sshd", "702", "0.3%", "8 MB" },
	{ "cron", "688", "0.1%", "3 MB" },
	{ "bash", "5127", "0.0%", "6 MB" },
};

static struct osc508_client *client;
static int current;
static int top; /* the first process on the screen */

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	static char descriptions[ROWS][64], keys[ROWS][COLUMNS][16];
	struct osc508_element *root, *grid, *row, *cell;
	const char *const *process;
	int i, y, col;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Process viewer";
	grid = osc508_add(tree, root, OSC508_ROLE_GRID, "processes");
	grid->label = "Processes";
	grid->rows = PROCESSES + 1; /* with the headers */
	grid->cols = COLUMNS;
	row = osc508_add(tree, grid, OSC508_ROLE_ROW, "headers");
	osc508_set_cell(row, 0, -1);
	for (col = 0; col < COLUMNS; col++) {
		cell = osc508_add(tree, row, OSC508_ROLE_COLUMNHEADER, columns[col]);
		cell->label = columns[col];
		osc508_set_cell(cell, 0, col);
	}
	for (y = 0; y < ROWS; y++) { /* only the processes on the screen */
		i = top + y;
		process = processes[i];
		snprintf(descriptions[y], sizeof descriptions[y], "PID %s, CPU %s, memory %s",
			 process[1], process[2], process[3]);
		row = osc508_add(tree, grid, OSC508_ROLE_ROW, process[1]);
		row->label = process[0];
		row->description = descriptions[y];
		row->selected = OSC508_BOOL(i == current);
		row->pos = i + 1;
		row->size = PROCESSES;
		row->actions = OSC508_ACTION_CLICK;
		osc508_set_cell(row, i + 1, -1);
		osc508_set_bounds(row, 0, y + 2, 42, 1);
		for (col = 0; col < COLUMNS; col++) {
			snprintf(keys[y][col], sizeof keys[y][col], "%s %s", process[1], columns[col]);
			cell = osc508_add(tree, row, col == 0 ? OSC508_ROLE_ROWHEADER : OSC508_ROLE_GRIDCELL,
					  keys[y][col]);
			cell->label = process[col];
			osc508_set_cell(cell, i + 1, col);
		}
	}
	tree->focus = processes[current][1];
}

static void line(const char *marker, const char *const *cells)
{
	printf("│ %s %-14s%6s%7s%8s  │\r\n", marker, cells[0], cells[1], cells[2], cells[3]);
}

static void draw(void)
{
	int i;

	printf("\033[H\033[J┌─ Processes ────────────────────────────┐\r\n");
	line(" ", columns);
	for (i = top; i < top + ROWS; i++)
		line(i == current ? ">" : " ", processes[i]);
	printf("└────────────────────────────────────────┘\r\n");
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

static void move(int to)
{
	current = to < 0 ? 0 : to >= PROCESSES ? PROCESSES - 1 : to;
	/* Scrolls it into view. */
	if (top > current)
		top = current;
	if (top < current - ROWS + 1)
		top = current - ROWS + 1;
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i;

	(void)user;
	for (i = 0; i < PROCESSES; i++) {
		if (strcmp(processes[i][1], action->key) == 0)
			move(i);
	}
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	settings.name = "processes";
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
			move(current - 1); /* Up */
		else if (strcmp(input, "\033[B") == 0)
			move(current + 1); /* Down */
		else if (strcmp(input, "\033[H") == 0)
			move(0); /* Home */
		else if (strcmp(input, "\033[F") == 0)
			move(PROCESSES - 1); /* End */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
