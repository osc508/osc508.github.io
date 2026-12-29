#include <poll.h>
#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define WIDTH 40 /* of the bar on the screen */
#define SIZE 5   /* of the part that moves while the length isn't known */
#define GAP 250  /* milliseconds between two frames */

enum stage { WAITING, DOWNLOADING, INSTALLING, INSTALLED };

static const char *const statuses[] = {
	"", "Downloading", "Installing", "Update installed",
};

static struct osc508_client *client;
static enum stage stage;
static int percent;
static int frames; /* since the install started */

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	struct osc508_element *root, *button, *status, *bar;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Updater";
	button = osc508_add(tree, root, OSC508_ROLE_BUTTON, "update");
	button->label = "Update";
	button->actions = OSC508_ACTION_CLICK;
	osc508_set_bounds(button, 0, 0, 10, 1);
	/* Says what's happening, but not how far along it is. */
	status = osc508_add(tree, root, OSC508_ROLE_STATUS, "status");
	status->value = statuses[stage];
	osc508_set_bounds(status, 0, 2, WIDTH, 1);
	if (stage == DOWNLOADING) {
		bar = osc508_add(tree, root, OSC508_ROLE_PROGRESSBAR, "download");
		bar->label = "Download";
		osc508_set_number(bar, percent, 0, 100);
		osc508_set_bounds(bar, 0, 3, WIDTH, 1);
	}
	if (stage == INSTALLING) {
		/* Without a number, because nobody knows how long it takes. */
		bar = osc508_add(tree, root, OSC508_ROLE_PROGRESSBAR, "install");
		bar->label = "Install";
		osc508_set_bounds(bar, 0, 3, WIDTH, 1);
	}
	tree->focus = "update";
}

/* The bar on the screen. */
static void draw_bar(void)
{
	int start = 0, end = percent * WIDTH / 100, i;

	if (stage == INSTALLING) {
		start = frames % (WIDTH - SIZE + 1);
		end = start + SIZE;
	}
	for (i = 0; i < WIDTH; i++)
		putchar(i >= start && i < end ? '#' : '-');
	if (stage == DOWNLOADING)
		printf(" %d%%", percent);
}

static int is_busy(void)
{
	return stage == DOWNLOADING || stage == INSTALLING;
}

static void draw(void)
{
	printf("\033[H\033[J\033[7m[ Update ]\033[0m\r\n\r\n%s\r\n", statuses[stage]);
	if (is_busy())
		draw_bar();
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

static void update(void)
{
	if (!is_busy()) {
		stage = DOWNLOADING;
		percent = 0;
		frames = 0;
	}
}

/* Runs several times a second while there's something to wait for. */
static void tick(void)
{
	if (percent < 100) {
		percent += 2;
	} else if (stage == DOWNLOADING) {
		/* Shows 100% for one frame first, so that it's read out. */
		stage = INSTALLING;
	} else {
		frames++;
		if (frames == 20)
			stage = INSTALLED;
	}
}

static void on_action(void *user, const struct osc508_action *action)
{
	(void)user;
	(void)action;
	update();
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	struct pollfd keyboard = { .fd = STDIN_FILENO, .events = POLLIN };
	char input[4096];
	ssize_t length;

	settings.name = "updater";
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
		if (poll(&keyboard, 1, is_busy() ? GAP : -1) == 0) {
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
		if (strcmp(input, " ") == 0 || strcmp(input, "\r") == 0)
			update(); /* Space and Enter */
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
