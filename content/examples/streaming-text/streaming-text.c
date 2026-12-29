#include <poll.h>
#include <stdio.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

#include "osc508.h"

#define GAP 100 /* milliseconds between two pieces of the reply */

static const char *const reply[] = {
	"The test fails because the session expires too soon. It",
	"lasts for 30 minutes, and the test moves the clock ahead",
	"by an hour. I made the session last for two hours.",
};

static struct osc508_client *client;
static char text[51]; /* what the user is typing */
static char question[51]; /* what they sent */
static int length; /* how much of the reply has arrived */
static int is_working;
static const char *status = "";

/* Describes the screen to screen readers. Runs after every frame. */
static void describe(struct osc508_tree *tree)
{
	static char whole[256], arrived[256];
	struct osc508_element *root, *log, *element;

	root = osc508_add(tree, NULL, OSC508_ROLE_GROUP, "root");
	root->label = "Assistant";
	/* It isn't live, because the reply changes all the time. */
	log = osc508_add(tree, root, OSC508_ROLE_LOG, "log");
	log->label = "Conversation";
	if (question[0]) {
		element = osc508_add(tree, log, OSC508_ROLE_TEXT, "question");
		element->label = question;
		osc508_set_bounds(element, 2, 0, (int)strlen(question), 1);
	}
	if (length > 0) {
		snprintf(whole, sizeof whole, "%s %s %s", reply[0], reply[1], reply[2]);
		snprintf(arrived, sizeof arrived, "%.*s", length, whole);
		element = osc508_add(tree, log, OSC508_ROLE_TEXT, "reply");
		element->label = arrived;
		osc508_set_bounds(element, 0, 2, 56, 3);
	}
	osc508_add(tree, root, OSC508_ROLE_STATUS, "status")->value = status;
	element = osc508_add(tree, root, OSC508_ROLE_TEXTBOX, "message");
	element->label = "Message";
	element->value = text;
	osc508_set_selection(element, (long)strlen(text), (long)strlen(text));
	osc508_set_bounds(element, 2, 8, 54, 1);
	tree->focus = "message";
}

static void draw(void)
{
	int i, left = length;

	printf("\033[H\033[J");
	if (question[0])
		printf("> %s", question);
	for (i = 0; i < 3 && left > 0; i++) {
		printf("\033[%dH%.*s", i + 3, left, reply[i]);
		left -= (int)strlen(reply[i]) + 1;
	}
	printf("\033[7H%s\033[9H> %s", status, text);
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

static void send(void)
{
	if (text[0] && !is_working) {
		strcpy(question, text);
		text[0] = '\0';
		length = 0;
		is_working = 1;
		status = "Working";
	}
}

static void press(char key)
{
	size_t end = strlen(text);

	if (key == '\r') { /* Enter */
		send();
	} else if (key == '\177' && end > 0) { /* Backspace */
		text[end - 1] = '\0';
	} else if (key >= ' ' && key <= '~' && end < sizeof text - 1) {
		text[end] = key;
		text[end + 1] = '\0';
	}
}

/* Runs when a piece of the reply arrives. */
static void tick(void)
{
	int size = (int)(strlen(reply[0]) + strlen(reply[1]) + strlen(reply[2])) + 2;

	length += 6;
	if (length >= size) {
		length = size;
		is_working = 0;
		status = "Reply finished";
	}
}

int main(void)
{
	struct osc508_options settings = { 0 };
	struct termios terminal, raw;
	struct pollfd keyboard = { .fd = STDIN_FILENO, .events = POLLIN };
	char input[4096];
	ssize_t count, i;

	settings.name = "assistant";
	client = osc508_new(STDIN_FILENO, STDOUT_FILENO, &settings);
	if (!client || tcgetattr(STDIN_FILENO, &terminal) != 0)
		return 1;
	raw = terminal;
	cfmakeraw(&raw);
	tcsetattr(STDIN_FILENO, TCSANOW, &raw);
	fputs("\033[?1049h", stdout); /* the alternate screen */
	fflush(stdout);
	osc508_start(client);

	for (;;) {
		draw();
		if (poll(&keyboard, 1, is_working ? GAP : -1) == 0) {
			tick();
			continue;
		}
		count = read(STDIN_FILENO, input, sizeof input);
		if (count <= 0)
			break;
		if (osc508_feed(client, input, (size_t)count) == OSC508_INPUT_MESSAGE)
			continue; /* a message from the terminal */
		if (input[0] == '\003')
			break; /* Ctrl+C */
		if (input[0] == '\033')
			continue; /* an arrow key */
		for (i = 0; i < count; i++)
			press(input[i]);
	}

	osc508_close(client); /* while the terminal is still in raw mode */
	fputs("\033[?1049l", stdout);
	fflush(stdout);
	tcsetattr(STDIN_FILENO, TCSANOW, &terminal);
	return 0;
}
