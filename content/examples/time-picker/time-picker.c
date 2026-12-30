#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define FIELDS 2
#define WIDTH 13

static struct {
	const char *name;
	int highest, value;
} fields[FIELDS] = {
	{ "Hours", 23, 7 },
	{ "Minutes", 59, 30 },
};

static struct osc508_client *client;
static int focus;

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *group, *element;
	int i;

	group = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "alarm");
	group->label = "Alarm";
	for (i = 0; i < FIELDS; i++) {
		element = osc508_add(tree, group, OSC508_ROLE_SPINBUTTON, fields[i].name);
		element->label = fields[i].name;
		/* a number, so without the zero in "07" */
		osc508_set_number(element, fields[i].value, 0, fields[i].highest);
		osc508_set_step(element, 1);
		element->actions = OSC508_ACTION_INCREMENT | OSC508_ACTION_DECREMENT;
		osc508_set_bounds(element, 0, i + 1, WIDTH, 1);
	}
	tree->focus = fields[focus].name;
}

static void draw(void)
{
	int i;

	printf("\033[H\033[JAlarm\r\n");
	for (i = 0; i < FIELDS; i++)
		printf("%s%-9s[%02d]\033[0m\r\n", i == focus ? "\033[7m" : "",
		       fields[i].name, fields[i].value);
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

/* Goes around at both ends: after 59 comes 0. */
static void change(int step)
{
	int count = fields[focus].highest + 1;

	fields[focus].value = (fields[focus].value + step + count) % count;
}

static void on_action(void *user, const struct osc508_action *action)
{
	int i;

	(void)user;
	for (i = 0; i < FIELDS; i++) {
		if (strcmp(fields[i].name, action->key) != 0)
			continue;
		focus = i;
		change(action->name == OSC508_ACTION_INCREMENT ? 1 : -1);
	}
}

int main(void)
{
	struct osc508_options config = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	config.name = "alarm";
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
		if (strcmp(input, "\t") == 0 || strcmp(input, "\033[Z") == 0)
			focus = 1 - focus; /* Tab, Shift+Tab */
		else if (strcmp(input, "\033[A") == 0)
			change(1); /* Up */
		else if (strcmp(input, "\033[B") == 0)
			change(-1); /* Down */
		else if (strcmp(input, "\033[5~") == 0)
			change(5); /* Page Up */
		else if (strcmp(input, "\033[6~") == 0)
			change(-5); /* Page Down */
		else if (strcmp(input, "\033[H") == 0)
			fields[focus].value = 0; /* Home */
		else if (strcmp(input, "\033[F") == 0)
			fields[focus].value = fields[focus].highest; /* End */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
