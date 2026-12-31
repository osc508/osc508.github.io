#include <poll.h>
#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <time.h>
#include <unistd.h>

#include "osc508.h"

#define METERS 3
#define READINGS 5
#define GAP 3000 /* milliseconds between two readings */
#define HIGH 90
#define WIDTH 33

static const char *const meters[METERS] = { "CPU", "Memory", "Disk" };
/* A real program would ask the system for these. Each line is one reading. */
static const int readings[READINGS][METERS] = {
	{ 30, 72, 55 },
	{ 45, 81, 55 },
	{ 38, 92, 56 },
	{ 60, 94, 56 },
	{ 35, 78, 56 },
};

static struct osc508_client *client;
static int reading;
static int focus;

static int is_high(int i)
{
	return readings[reading][i] >= HIGH;
}

static const char *status(void)
{
	static char text[64];
	int i;

	for (i = 0; i < METERS; i++) {
		if (is_high(i)) {
			snprintf(text, sizeof text, "%s is almost full", meters[i]);
			return text;
		}
	}
	return "";
}

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *meter;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Server";
	for (i = 0; i < METERS; i++) {
		meter = osc508_add(tree, root, OSC508_ROLE_METER, meters[i]);
		meter->label = meters[i]; /* without the number */
		if (is_high(i))
			meter->description = "Almost full"; /* it's red on the screen */
		osc508_set_number(meter, readings[reading][i], 0, 100);
		osc508_set_bounds(meter, 0, i + 1, WIDTH, 1);
	}
	osc508_add(tree, root, OSC508_ROLE_STATUS, "status")->value = status();
	tree->focus = meters[focus];
}

static void draw(void)
{
	int i, number;

	printf("\033[H\033[JServer\r\n");
	for (i = 0; i < METERS; i++) {
		number = readings[reading][i];
		printf("%s%s%-8s%.*s%.*s %3d%%\033[0m\r\n", i == focus ? "\033[7m" : "",
		       is_high(i) ? "\033[31m" : "", meters[i], number / 5,
		       "####################", 20 - number / 5, "--------------------", number);
	}
	printf("\r\n%s", status());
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

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	struct pollfd keyboard = { .fd = STDIN_FILENO, .events = POLLIN };
	char input[4096];
	ssize_t length;
	long long due, wait;

	settings.name = "monitor";
	client = osc508_new(STDIN_FILENO, STDOUT_FILENO, &settings);
	if (!client || tcgetattr(STDIN_FILENO, &terminal) != 0)
		return 1;
	raw = terminal;
	cfmakeraw(&raw);
	tcsetattr(STDIN_FILENO, TCSANOW, &raw);
	fputs("\033[?1049h\033[?25l", stdout); /* the alternate screen, without a cursor */
	fflush(stdout);
	osc508_start(client);

	due = now() + GAP; /* when the next reading is */
	for (;;) {
		draw();
		wait = due - now();
		if (poll(&keyboard, 1, wait > 0 ? (int)wait : 0) == 0) {
			reading = (reading + 1) % READINGS;
			due += GAP;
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
		if (strcmp(input, "\033[A") == 0 && focus > 0)
			focus--; /* Up */
		else if (strcmp(input, "\033[B") == 0 && focus < METERS - 1)
			focus++; /* Down */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
