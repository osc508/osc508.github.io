#include "osc508.h"

void draw(void);
void open_editor(const char *path);
void log_error(const char *message);

void publish(struct osc508 *session)
{
	/* #publish */
	draw();

	if (osc508_wanted(session)) {
		struct osc508_tree *tree = osc508_tree_new();
		struct osc508_element *list, *item;
		enum osc508_error error;

		list = osc508_add(tree, NULL, OSC508_LISTBOX, "files");
		list->label = "Files";
		item = osc508_add(tree, list, OSC508_OPTION, "file:main.c");
		item->label = "main.c, modified";
		item->selected = OSC508_TRUE;
		tree->focus = "file:main.c";

		error = osc508_publish(session, tree);
		if (error)
			log_error(osc508_strerror(error));
		osc508_tree_free(tree);
	}
	/* #end */
}

void suspend(struct osc508 *session, const char *path)
{
	/* #suspend */
	osc508_suspend(session);
	open_editor(path);
	osc508_resume(session);
	/* #end */
}
