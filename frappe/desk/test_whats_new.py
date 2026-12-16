import frappe
from frappe.desk.whats_new import SEEN_KEY, count_unseen, get_items, load_items, mark_seen
from frappe.tests import IntegrationTestCase


class TestWhatsNew(IntegrationTestCase):
	def setUp(self):
		frappe.set_user("test@example.com")
		frappe.defaults.clear_user_default(SEEN_KEY)

	def tearDown(self):
		frappe.set_user("Administrator")

	def test_items_have_ids_and_valid_steps(self):
		ids = [item["id"] for item in load_items()]
		self.assertEqual(len(ids), len(set(ids)))
		for item in load_items():
			for step in item.get("steps", []):
				self.assertTrue(step["selector"] and step["text"])
			if item.get("steps"):
				self.assertTrue(item.get("route"))

	def test_mark_seen_counts_each_item_once(self):
		first, second = (item["id"] for item in load_items()[:2])
		total = len(load_items())
		self.assertEqual(count_unseen(), total)

		mark_seen(first)
		mark_seen(second)
		mark_seen(first)

		self.assertEqual(count_unseen(), total - 2)
		seen = {item["id"] for item in get_items() if item["seen"]}
		self.assertEqual(seen, {first, second})

	def test_seen_is_per_user(self):
		mark_seen(load_items()[0]["id"])
		frappe.set_user("test1@example.com")
		frappe.defaults.clear_user_default(SEEN_KEY)
		self.assertEqual(count_unseen(), len(load_items()))

	def test_unknown_item_is_rejected(self):
		self.assertRaises(frappe.ValidationError, mark_seen, "no-such-item")
