#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

/* The start of The Raven, by Edgar Allan Poe */
static const char *const poem[] = {
	"Once upon a midnight dreary, while I pondered, weak and weary,",
	"Over many a quaint and curious volume of forgotten lore—",
	"While I nodded, nearly napping, suddenly there came a tapping,",
	"As of some one gently rapping, rapping at my chamber door.",
	"“’Tis some visitor,” I muttered, “tapping at my chamber door—",
	"Only this and nothing more.”",
	"Ah, distinctly I remember it was in the bleak December;",
	"And each separate dying ember wrought its ghost upon the floor.",
	"Eagerly I wished the morrow;—vainly I had sought to borrow",
	"From my books surcease of sorrow—sorrow for the lost Lenore—",
	"For the rare and radiant maiden whom the angels name Lenore—",
	"Nameless here for evermore.",
	"And the silken, sad, uncertain rustling of each purple curtain",
	"Thrilled me—filled me with fantastic terrors never felt before;",
	"So that now, to still the beating of my heart, I stood repeating",
	"“’Tis some visitor entreating entrance at my chamber door—",
	"Some late visitor entreating entrance at my chamber door;—",
	"This it is and nothing more.”",
	"Presently my soul grew stronger; hesitating then no longer,",
	"“Sir,” said I, “or Madam, truly your forgiveness I implore;",
	"But the fact is I was napping, and so gently you came rapping,",
	"And so faintly you came tapping, tapping at my chamber door,",
	"That I scarce was sure I heard you”—here I opened wide the door;—",
	"Darkness there and nothing more.",
};
enum {
	LINES = sizeof poem / sizeof poem[0],
	ROWS = 8, /* how many lines fit on the screen */
	WIDTH = 66,
	LAST = LINES - ROWS, /* the furthest that it scrolls */
};

static struct osc508_client *client;
static int top; /* the first line on the screen */
static int current; /* the line that the user is on */

/* Describes the whole poem to screen readers, with the lines that are out of view. */
static void describe(struct osc508_tree *tree)
{
	static char keys[LINES][32], shown[64];
	struct osc508_element *root, *line;
	int i;

	root = osc508_add(tree, NULL, OSC508_ROLE_REGION, "root");
	root->label = "The Raven";
	snprintf(shown, sizeof shown, "Lines %d to %d of %d", top + 1, top + ROWS, LINES);
	root->description = shown;
	root->actions = OSC508_ACTION_SCROLL_UP | OSC508_ACTION_SCROLL_DOWN;
	osc508_set_bounds(root, 0, 0, WIDTH, ROWS);
	for (i = 0; i < LINES; i++) {
		snprintf(keys[i], sizeof keys[i], "line %d", i + 1);
		line = osc508_add(tree, root, OSC508_ROLE_TEXT, keys[i]);
		line->label = poem[i];
		line->actions = OSC508_ACTION_SCROLL_INTO_VIEW;
		/* Only a line that's on the screen has a place there. */
		if (i >= top && i < top + ROWS)
			osc508_set_bounds(line, 0, i - top, WIDTH, 1);
	}
	tree->focus = keys[current];
}

static void draw(void)
{
	int i;

	printf("\033[H\033[J");
	for (i = top; i < top + ROWS; i++)
		printf("%s%s\033[0m\r\n", i == current ? "\033[7m" : "", poem[i]);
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

static int clamp(int number, int least, int most)
{
	return number > most ? most : number < least ? least : number;
}

/* Scrolls as little as it takes to show a line. */
static void show(int line)
{
	top = clamp(top, line - ROWS + 1, line);
}

/* Moves the focus this many lines, and scrolls if the new one isn't on the screen. */
static void move(int lines)
{
	current = clamp(current + lines, 0, LINES - 1);
	show(current);
}

/* Scrolls this many lines, and keeps the focus on the screen. */
static void scroll(int lines)
{
	top = clamp(top + lines, 0, LAST);
	current = clamp(current, top, top + ROWS - 1);
}

static void press(const char *key)
{
	if (strcmp(key, "\033[A") == 0)
		move(-1); /* Up */
	else if (strcmp(key, "\033[B") == 0)
		move(1); /* Down */
	else if (strcmp(key, "\033[5~") == 0)
		move(-ROWS); /* Page Up */
	else if (strcmp(key, "\033[6~") == 0)
		move(ROWS); /* Page Down */
	else if (strcmp(key, "\033[H") == 0)
		move(-LINES); /* Home */
	else if (strcmp(key, "\033[F") == 0)
		move(LINES); /* End */
}

static void on_action(void *user, const struct osc508_action *action)
{
	int line;

	(void)user;
	if (action->name == OSC508_ACTION_SCROLL_UP)
		scroll(-ROWS);
	else if (action->name == OSC508_ACTION_SCROLL_DOWN)
		scroll(ROWS);
	else if (sscanf(action->key, "line %d", &line) == 1)
		show(line - 1); /* A screen reader has got to this line. The focus stays where it is. */
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	char input[4096];
	ssize_t length;

	settings.name = "raven";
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
		press(input);
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?25h\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
