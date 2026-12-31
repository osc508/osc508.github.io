#include <poll.h>
#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <time.h>
#include <unistd.h>

#include "osc508.h"

#define LENGTH 20 /* seconds */
#define GAP 1000 /* milliseconds between two ticks */

enum { START, RESET };

static struct osc508_client *client;
static int left = LENGTH;
static int is_running;
static long long due; /* when the next tick is, while it's running */
static int focus = START;
static const char *status = "";

/* The time that's left, for the screen. */
static const char *clock_text(void)
{
	static char text[16];

	snprintf(text, sizeof text, "%d:%02d", left / 60, left % 60);
	return text;
}

/* Says the time that's left. */
static void announce(void)
{
	char text[32];

	snprintf(text, sizeof text, left == 1 ? "%d second left" : "%d seconds left", left);
	osc508_announce(client, text, OSC508_PRIORITY_POLITE);
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *timer, *start, *reset;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Kitchen timer";
	timer = osc508_add(tree, root, OSC508_ROLE_TIMER, "timer");
	timer->label = "Tea";
	timer->value = clock_text(); /* it isn't live, or the user would hear every second */
	osc508_set_bounds(timer, 0, 0, 9, 1);
	start = osc508_add(tree, root, OSC508_ROLE_BUTTON, "start");
	start->label = is_running ? "Pause" : "Start";
	start->actions = OSC508_ACTION_CLICK;
	osc508_set_bounds(start, 0, 2, 9, 1);
	reset = osc508_add(tree, root, OSC508_ROLE_BUTTON, "reset");
	reset->label = "Reset";
	reset->actions = OSC508_ACTION_CLICK;
	osc508_set_bounds(reset, 10, 2, 9, 1);
	osc508_add(tree, root, OSC508_ROLE_STATUS, "status")->value = status;
	tree->focus = focus == START ? "start" : "reset";
}

static void draw(void)
{
	printf("\033[H\033[JTea  %s\r\n\r\n", clock_text());
	printf("%s[ %s ]\033[0m ", focus == START ? "\033[7m" : "", is_running ? "Pause" : "Start");
	printf("%s[ Reset ]\033[0m\r\n\r\n%s", focus == RESET ? "\033[7m" : "", status);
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

/* The time in milliseconds. */
static long long now(void)
{
	struct timespec time;

	clock_gettime(CLOCK_MONOTONIC, &time);
	return time.tv_sec * 1000LL + time.tv_nsec / 1000000;
}

/* Runs every second. */
static void tick(void)
{
	left--;
	due += GAP;
	if (left == 10)
		announce();
	if (left == 0) {
		is_running = 0;
		status = "Your tea is ready";
	}
}

static void press(int button)
{
	if (button == START && is_running) {
		is_running = 0; /* pauses it */
		return;
	}
	if (button == RESET || left == 0) {
		left = LENGTH;
		status = "";
	}
	is_running = button == START;
	due = now() + GAP;
}

static void on_action(void *user, const struct osc508_action *action)
{
	(void)user;
	press(strcmp(action->key, "start") == 0 ? START : RESET);
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	struct pollfd keyboard = { .fd = STDIN_FILENO, .events = POLLIN };
	char input[4096];
	ssize_t length;
	long long wait;

	settings.name = "tea";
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
		wait = due - now();
		if (poll(&keyboard, 1, !is_running ? -1 : wait > 0 ? (int)wait : 0) == 0) {
			tick();
			continue;
		}
		length = read(STDIN_FILENO, input, sizeof input - 1);
		if (length <= 0)
			break;
		if (osc508_feed(client, input, (size_t)length) == OSC508_INPUT_MESSAGE)
			continue; /* a message from the terminal */
		input[length] = '\0';
		if (input[0] == '\003')
			break; /* Ctrl+C */
		if (strcmp(input, "\t") == 0 || strcmp(input, "\033[Z") == 0)
			focus = focus == START ? RESET : START; /* Tab and Shift+Tab */
		else if (strcmp(input, " ") == 0 || strcmp(input, "\r") == 0)
			press(focus); /* Space and Enter */
		else if (strcmp(input, "t") == 0)
			announce();
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
