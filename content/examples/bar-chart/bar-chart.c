#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define DAYS 7
#define WIDTH 30
#define SUMMARY "Most on Thursday, 84. Fewest on Sunday, 12."
#define TREND "Response time, down from 180 to 95 ms over the week"

static const char *const days[DAYS] = {
	"Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
};
static const int visitors[DAYS] = { 40, 62, 55, 84, 71, 23, 12 };

/* What the user can move to: the summary, the bars and the small chart below. */
enum { TEXT, BARS, TREND_LINE = BARS + DAYS };

static struct osc508_client *client;
static int focus = TEXT;

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	static char labels[DAYS][32];
	struct osc508_element *root, *chart, *summary, *bars, *bar, *trend;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_REGION, "root");
	root->label = "Website statistics";
	chart = osc508_add(tree, root, OSC508_ROLE_FIGURE, "chart");
	chart->label = "Visitors this week";
	osc508_set_bounds(chart, 0, 0, sizeof SUMMARY - 1, DAYS + 2);
	summary = osc508_add(tree, chart, OSC508_ROLE_TEXT, "summary");
	summary->label = SUMMARY;
	osc508_set_bounds(summary, 0, 1, sizeof SUMMARY - 1, 1);
	bars = osc508_add(tree, chart, OSC508_ROLE_LIST, "bars");
	for (i = 0; i < DAYS; i++) {
		snprintf(labels[i], sizeof labels[i], "%s, %d", days[i], visitors[i]);
		bar = osc508_add(tree, bars, OSC508_ROLE_LISTITEM, days[i]);
		bar->label = labels[i];
		bar->pos = i + 1;
		bar->size = DAYS;
		osc508_set_bounds(bar, 0, i + 2, WIDTH, 1);
	}
	trend = osc508_add(tree, root, OSC508_ROLE_IMAGE, "trend");
	trend->label = TREND;
	osc508_set_bounds(trend, 0, DAYS + 3, WIDTH, 1);
	tree->focus = focus == TEXT ? "summary" : focus == TREND_LINE ? "trend" : days[focus - BARS];
}

static void draw_line(int stop, const char *text)
{
	printf(stop == focus ? "\033[7m%s\033[0m\r\n" : "%s\r\n", text);
}

static void draw(void)
{
	char line[WIDTH + 1];
	int i;

	printf("\033[H\033[JVisitors this week\r\n");
	draw_line(TEXT, SUMMARY);
	for (i = 0; i < DAYS; i++) {
		snprintf(line, sizeof line, "%.3s  %-22.*s%3d", days[i], visitors[i] / 4,
			 "######################", visitors[i]);
		draw_line(BARS + i, line);
	}
	printf("\r\n");
	draw_line(TREND_LINE, "Response time  █▇▇▅▄▂▂  95 ms");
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
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	settings.name = "statistics";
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
		if (strcmp(input, "\033[A") == 0 && focus > TEXT)
			focus--; /* Up */
		else if (strcmp(input, "\033[B") == 0 && focus < TREND_LINE)
			focus++; /* Down */
		else if (strcmp(input, "\033[H") == 0)
			focus = TEXT; /* Home */
		else if (strcmp(input, "\033[F") == 0)
			focus = TREND_LINE; /* End */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
