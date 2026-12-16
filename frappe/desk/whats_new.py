import json
from functools import cache

import frappe
from frappe import _

SEEN_KEY = "whats_new_seen"


@cache
def load_items() -> tuple[dict, ...]:
	"""Release items from `frappe/whats_new.json`, newest first."""
	with open(frappe.get_app_path("frappe", "whats_new.json")) as f:
		return tuple(json.load(f))


def get_seen() -> list[str]:
	return frappe.defaults.get_user_default_as_list(SEEN_KEY)


def count_unseen() -> int:
	seen = set(get_seen())
	return sum(item["id"] not in seen for item in load_items())


@frappe.whitelist()
def get_items() -> list[dict]:
	seen = set(get_seen())
	return [
		{
			**item,
			"title": _(item["title"]),
			"description": _(item["description"]),
			"steps": [{**step, "text": _(step["text"])} for step in item.get("steps", [])],
			"seen": item["id"] in seen,
		}
		for item in load_items()
	]


@frappe.whitelist(methods=["POST"])
def mark_seen(item_id: str) -> None:
	if item_id not in {item["id"] for item in load_items()}:
		frappe.throw(_("Unknown What's New item: {0}").format(item_id))

	if item_id not in get_seen():
		frappe.defaults.add_user_default(SEEN_KEY, item_id)
