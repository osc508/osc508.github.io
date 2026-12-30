#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define SLIDERS 3
#define STEP 5
#define WIDTH 35

static const char *const names[SLIDERS] = { "Master", "Music", "Effects" };

static struct osc508_client *client;
static int volume[SLIDERS] = { 80, 50, 65 };
static int focus;

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *group, *element;
	int i;

	group = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "mixer");
	group->label = "Volume";
	for (i = 0; i < SLIDERS; i++) {
		element = osc508_add(tree, group, OSC508_ROLE_SLIDER, names[i]);
		element->label = names[i]; /* without the number */
		osc508_set_number(element, volume[i], 0, 100);
		osc508_set_step(element, STEP);
		element->actions = OSC508_ACTION_INCREMENT | OSC508_ACTION_DECREMENT;
		osc508_set_bounds(element, 0, i + 1, WIDTH, 1);
	}
	tree->focus = names[focus];
}

static void draw(void)
{
	int i, filled;

	printf("\033[H\033[JVolume\r\n");
	for (i = 0; i < SLIDERS; i++) {
		filled = volume[i] / STEP;
		printf("%s%-9s%.*sO%.*s %3d%%\033[0m\r\n", i == focus ? "\033[7m" : "",
		       names[i], filled, "====================", 20 - filled,
		       "--------------------", volume[i]);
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

static void change(int i, int number)
{
	volume[i] = number < 0 ? 0 : number > 100 ? 100 : number;
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i, step = action->name == OSC508_ACTION_INCREMENT ? STEP : -STEP;

	(void)user;
	for (i = 0; i < SLIDERS; i++)
		if (strcmp(names[i], action->key) == 0)
			change(i, volume[i] + step);
}

int main(void)
{
	struct osc508_options config = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	config.name = "mixer";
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
		if (strcmp(input, "\033[C") == 0 || strcmp(input, "\033[A") == 0)
			change(focus, volume[focus] + STEP); /* Right and Up */
		else if (strcmp(input, "\033[D") == 0 || strcmp(input, "\033[B") == 0)
			change(focus, volume[focus] - STEP); /* Left and Down */
		else if (strcmp(input, "\033[H") == 0 || strcmp(input, "\033[1~") == 0)
			change(focus, 0); /* Home */
		else if (strcmp(input, "\033[F") == 0 || strcmp(input, "\033[4~") == 0)
			change(focus, 100); /* End */
		else if (strcmp(input, "\t") == 0)
			focus = (focus + 1) % SLIDERS;
		else if (strcmp(input, "\033[Z") == 0)
			focus = (focus + SLIDERS - 1) % SLIDERS; /* Shift+Tab */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
