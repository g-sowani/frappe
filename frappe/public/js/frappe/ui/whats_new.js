frappe.provide("frappe.ui.whats_new");

Object.assign(frappe.ui.whats_new, {
	load() {
		return frappe.require(["whats_new.bundle.js", "whats_new.bundle.css"]);
	},

	open() {
		return this.load().then(() => frappe.ui.whats_new.tour.open());
	},

	unseen() {
		return frappe.boot.whats_new_unseen || 0;
	},

	set_unseen(count) {
		frappe.boot.whats_new_unseen = count;
		this.render_badges();
	},

	render_badges() {
		const count = this.unseen();
		$(".whats-new-count")
			.text(count || "")
			.toggleClass("hidden", !count)
			.attr("aria-label", count ? __("{0} unread", [count]) : null);
	},

	trip_key() {
		return `whats_new_trip:${frappe.session.user}`;
	},

	resume_trip() {
		if (localStorage.getItem(this.trip_key())) {
			this.load().then(() => frappe.ui.whats_new.tour.resume());
		}
	},
});

$(document).on("app_ready", () => {
	if (frappe.session.user === "Guest") return;
	frappe.ui.whats_new.resume_trip();
});
