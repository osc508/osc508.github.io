#include <unistd.h>

#include "osc508.h"
#include "osc508_curses.h"

void draw(void);
void open_editor(const char *path);
void log_error(const char *message);
void enable_raw_mode(void);
void disable_raw_mode(void);
void handle_keys(const char *input, size_t length);
void handle_key(int key);
void draw_chart(void);
void copy_selection(void);
struct osc508_tree *make_tree(void);
void on_demand(void *user);
void on_action(void *user, const struct osc508_action *action);

void publish(struct osc508_client *client)
{
	/* #publish */
	draw();

	if (osc508_wanted(client)) {
		struct osc508_tree *tree = osc508_tree_new();
		struct osc508_element *list, *item;
		enum osc508_error error;

		list = osc508_add(tree, NULL, OSC508_ROLE_LISTBOX, "files");
		list->label = "Files";
		item = osc508_add(tree, list, OSC508_ROLE_OPTION, "file:main.c");
		item->label = "main.c, modified";
		item->selected = OSC508_TRUE;
		tree->focus = "file:main.c";

		error = osc508_publish(client, tree);
		if (error)
			log_error(osc508_strerror(error));
		osc508_tree_free(tree);
	}
	/* #end */
}

void suspend(struct osc508_client *client, const char *path)
{
	/* #suspend */
	osc508_suspend(client);
	open_editor(path);
	osc508_resume(client);
	/* #end */
}

struct osc508_client *start_client(void)
{
	/* #new */
	struct osc508_options options = { 0 };
	struct osc508_client *client;

	options.name = "myapp";
	options.on_demand = on_demand;
	options.on_action = on_action;

	client = osc508_new(STDIN_FILENO, STDOUT_FILENO, &options);
	if (client)
		osc508_start(client);
	/* #end */
	return client;
}

void start(struct osc508_client *client)
{
	/* #start */
	enable_raw_mode();
	osc508_start(client);
	/* #end */
}

void feed(struct osc508_client *client)
{
	/* #feed */
	char input[256];
	ssize_t length = read(STDIN_FILENO, input, sizeof input);

	if (length > 0 && osc508_feed(client, input, length) != OSC508_INPUT_MESSAGE)
		handle_keys(input, length);
	/* #end */
}

void wanted(struct osc508_client *client)
{
	/* #wanted */
	if (osc508_wanted(client)) {
		struct osc508_tree *tree = make_tree();
		osc508_publish(client, tree);
		osc508_tree_free(tree);
	}
	/* #end */
}

void clear_tree(struct osc508_client *client)
{
	/* #clear */
	draw_chart();
	osc508_clear(client);
	/* #end */
}

void announce(struct osc508_client *client)
{
	/* #announce */
	copy_selection();
	osc508_announce(client, "Copied to clipboard", OSC508_PRIORITY_POLITE);
	/* #end */
}

void resume(struct osc508_client *client, const char *path)
{
	/* #resume */
	osc508_suspend(client);
	open_editor(path);
	enable_raw_mode();
	osc508_resume(client);
	draw();
	/* #end */
}

void close_client(struct osc508_client *client)
{
	/* #close */
	osc508_close(client);
	disable_raw_mode();
	/* #end */
}

void element(struct osc508_tree *tree, struct osc508_element *list)
{
	/* #type.element */
	struct osc508_element *file = osc508_add(tree, list, OSC508_ROLE_OPTION, "file:main.c");

	file->label = "main.c, modified";
	file->selected = OSC508_TRUE;
	file->pos = 212;
	file->size = 5000;
	file->actions = OSC508_ACTION_FOCUS | OSC508_ACTION_CLICK;
	osc508_set_bounds(file, 0, 4, 80, 1);
	/* #end */
}

void connect_list(struct osc508_tree *tree, struct osc508_element *field, struct osc508_element *list,
		  const char *selected, int pressed_arrow)
{
	/* #connect-list */
	/* The list already has its items. */
	tree->focus = osc508_connect_list(field, list, selected, pressed_arrow);
	/* #end */
}

void split_text(struct osc508_client *client, const char *answer)
{
	/* #split-text */
	char part[OSC508_PART_SIZE];

	while (osc508_next_part(&answer, part))
		osc508_announce(client, part, OSC508_PRIORITY_POLITE);
	/* #end */
}

void curses_start(struct osc508_options *options)
{
	struct osc508_client *client;

	/* #curses-start */
	initscr();
	raw();
	noecho();
	keypad(stdscr, TRUE);
	osc508_curses_start();

	options->text_actions = 1;
	client = osc508_new(STDIN_FILENO, STDOUT_FILENO, options);
	osc508_start(client);
	/* #end */
}

void curses_key(struct osc508_client *client)
{
	/* #curses-key */
	int key = getch();

	if (!osc508_curses_key(client, stdscr, key))
		handle_key(key);
	/* #end */
}
