const TRIED_KEY = () => `whats_new_tried:${frappe.session.user}`;

class WhatsNewTour {
	constructor() {
		this.items = null;
		this.list = [];
		this.idx = 0;
		this.trip = null;
		this.tried = JSON.parse(localStorage.getItem(TRIED_KEY()) || "{}");
		this.follow = () => this.place_hint();
	}

	fetch_items() {
		if (this.items) return Promise.resolve(this.items);
		return frappe.xcall("frappe.desk.whats_new.get_items").then((items) => {
			this.items = items;
			return items;
		});
	}

	open(idx) {
		return this.fetch_items().then(() => {
			if (!this.trip) {
				this.list = this.items.filter((item) => !item.seen);
				this.origin = { route: frappe.get_route(), title: document.title };
			}
			const first_unseen = this.list.findIndex((item) => !item.seen);
			this.idx = idx ?? Math.max(0, first_unseen);
			this.show_dialog();
		});
	}

	show_all() {
		this.list = this.items;
		this.idx = 0;
		this.render();
	}

	show_dialog() {
		this.stop_hint();
		if (!this.dialog) {
			this.dialog = new frappe.ui.Dialog({
				title: __("What's New"),
				size: "large",
				fields: [{ fieldtype: "HTML", fieldname: "card" }],
			});
			this.dialog.$wrapper.addClass("whats-new-dialog");
			this.dialog.on_hide = () => !this.leaving && this.end_trip();
			this.bind_card();
		}
		this.leaving = false;
		this.dialog.show();
		this.render();
	}

	render() {
		const $card = this.dialog.fields_dict.card.$wrapper;
		const item = this.list[this.idx];
		if (!this.list.length) {
			$card.html(this.up_to_date_html());
		} else if (!item) {
			$card.html(this.summary_html());
		} else {
			$card.html(this.card_html(item));
			this.mark_seen(item);
		}
		$card.find("[data-autofocus]").trigger("focus");
	}

	card_html(item) {
		const n = this.list.length;
		const tried = this.tried[item.id];
		const media = item.image
			? `<img src="${encodeURI(item.image)}" alt="" loading="lazy">`
			: frappe.utils.icon(item.icon || "sparkles", "xl");
		const dots = this.list
			.map(
				(x, k) => `<button class="whats-new-dot ${this.tried[x.id] ? "tried" : ""}"
					data-idx="${k}" aria-label="${frappe.utils.escape_html(x.title)}"
					${k === this.idx ? 'aria-current="true"' : ""}><i></i></button>`
			)
			.join("");
		const back = this.idx
			? `<button class="es-button" data-variant="ghost" data-idx="${this.idx - 1}">${__(
					"Back"
			  )}</button>`
			: "";
		const try_it = item.steps?.length
			? `<button class="es-button" ${tried ? "" : 'data-variant="solid" data-autofocus'}
				data-action="try">${tried ? __("Try again") : __("Try it")}</button>`
			: "";
		const next_solid = !item.steps?.length || tried;
		return `
			<div class="whats-new-meta text-muted">${__("Version {0}, {1} of {2}", [
				item.version,
				this.idx + 1,
				n,
			])}</div>
			<div class="whats-new-media">${media}</div>
			<div class="whats-new-text">
				<h3>${frappe.utils.escape_html(item.title)}</h3>
				<p class="text-muted">${frappe.utils.escape_html(item.description)}</p>
				${tried ? `<p class="whats-new-tried">${__("You tried this")}</p>` : ""}
			</div>
			<div class="whats-new-footer">
				${back}
				<div class="whats-new-dots">${dots}</div>
				${try_it}
				<button class="es-button" ${next_solid ? 'data-variant="solid" data-autofocus' : ""}
					data-idx="${this.idx + 1}">${__("Next")}</button>
			</div>`;
	}

	summary_html() {
		const rows = this.list
			.map((item, k) => {
				const state = this.tried[item.id]
					? `<span class="whats-new-tried">${__("Tried")}</span>`
					: `<span class="text-muted">${
							item.steps?.length ? __("Not tried") : __("Read")
					  }</span>`;
				return `<button class="whats-new-row" data-idx="${k}">
					<span>${frappe.utils.escape_html(item.title)}</span>${state}</button>`;
			})
			.join("");
		const moved = this.origin && frappe.get_route_str() !== this.origin.route.join("/");
		const go_back = moved
			? `<button class="es-button" data-action="return">${__("Return to {0}", [
					frappe.utils.escape_html(this.origin.title),
			  ])}</button>`
			: "";
		return `
			<h3>${__("That's everything new")}</h3>
			<div class="whats-new-summary">${rows}</div>
			<div class="whats-new-footer">
				<button class="es-button" data-variant="ghost" data-idx="${this.list.length - 1}">
					${__("Back")}</button>
				<span class="whats-new-spacer"></span>
				${go_back}
				<button class="es-button" data-variant="solid" data-autofocus data-action="close">
					${moved ? __("Stay here") : __("Done")}</button>
			</div>`;
	}

	up_to_date_html() {
		return `
			<h3>${__("You're up to date")}</h3>
			<p class="text-muted">${__("Nothing has been added since you last checked.")}</p>
			<div class="whats-new-footer">
				<button class="es-button" data-action="all">${__("See recent releases")}</button>
				<span class="whats-new-spacer"></span>
				<button class="es-button" data-variant="solid" data-autofocus data-action="close">
					${__("Close")}</button>
			</div>`;
	}

	bind_card() {
		const $card = this.dialog.fields_dict.card.$wrapper;
		$card.on("click", "[data-idx]", (e) => {
			this.idx = cint(e.currentTarget.dataset.idx);
			this.render();
		});
		$card.on("click", "[data-action]", (e) => {
			const action = e.currentTarget.dataset.action;
			if (action === "try") this.start_trip(this.list[this.idx]);
			if (action === "all") this.show_all();
			if (action === "close") this.dialog.hide();
			if (action === "return") {
				this.dialog.hide();
				frappe.set_route(this.origin.route);
			}
		});
		this.dialog.$wrapper.on("keydown", (e) => {
			if (!this.list.length || $(e.target).is("input, select, textarea")) return;
			const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
			if (!step) return;
			this.idx = Math.min(this.list.length, Math.max(0, this.idx + step));
			this.render();
		});
	}

	mark_seen(item) {
		if (item.seen) return;
		item.seen = true;
		frappe.ui.whats_new.set_unseen(Math.max(0, frappe.ui.whats_new.unseen() - 1));
		frappe.xcall("frappe.desk.whats_new.mark_seen", { item_id: item.id });
	}

	start_trip(item) {
		this.trip = { id: item.id, step: 0, done: false };
		this.save_trip();
		this.leaving = true;
		this.dialog.hide();
		frappe.set_route(item.route);
		this.start_hint();
	}

	resume() {
		return this.fetch_items().then(() => {
			const saved = JSON.parse(localStorage.getItem(frappe.ui.whats_new.trip_key()));
			const trip_item = this.items.find((item) => item.id === saved?.id);
			if (!trip_item?.steps?.length) return this.end_trip();
			this.trip = saved;
			this.list = saved.list
				? this.items.filter((item) => saved.list.includes(item.id))
				: this.items;
			this.origin = saved.origin;
			this.start_hint();
		});
	}

	save_trip() {
		localStorage.setItem(
			frappe.ui.whats_new.trip_key(),
			JSON.stringify({
				...this.trip,
				list: this.list.map((item) => item.id),
				origin: this.origin,
			})
		);
	}

	end_trip() {
		this.trip = null;
		localStorage.removeItem(frappe.ui.whats_new.trip_key());
		this.stop_hint();
	}

	trip_item() {
		return this.items.find((item) => item.id === this.trip?.id);
	}

	back_to_card() {
		const idx = this.list.findIndex((item) => item.id === this.trip.id);
		this.open(Math.max(0, idx));
	}

	start_hint() {
		this.stop_hint();
		this.$ring = $(`<div class="whats-new-ring" aria-hidden="true"></div>`).appendTo("body");
		this.$tip = $(`<div class="whats-new-tip" role="status"></div>`).appendTo("body");
		this.$dock = $(
			`<div class="whats-new-dock" role="region" aria-label="${__(
				"What's New, in progress"
			)}"></div>`
		).appendTo("body");
		this.$dock.on("click", "[data-action]", (e) => {
			const action = e.currentTarget.dataset.action;
			if (action === "back") this.back_to_card();
			if (action === "resume") frappe.set_route(this.trip_item().route);
			if (action === "stop") this.end_trip();
		});
		this.on_press = (e) => this.advance(e.target);
		document.addEventListener("click", this.on_press, true);
		document.addEventListener("change", this.on_press, true);
		window.addEventListener("resize", this.follow);
		document.addEventListener("scroll", this.follow, true);
		$("body").addClass("whats-new-touring");
		this.timer = setInterval(() => this.place_hint(), 300);
		this.place_hint();
	}

	stop_hint() {
		clearInterval(this.timer);
		$("body").removeClass("whats-new-touring");
		if (this.on_press) {
			document.removeEventListener("click", this.on_press, true);
			document.removeEventListener("change", this.on_press, true);
		}
		window.removeEventListener("resize", this.follow);
		document.removeEventListener("scroll", this.follow, true);
		[this.$ring, this.$tip, this.$dock].forEach(($el) => $el?.remove());
		this.$ring = this.$tip = this.$dock = this.mode = this.shown = null;
	}

	// The furthest step whose target is on screen, so a person who skips ahead is not held back.
	find_target() {
		const steps = this.trip_item().steps;
		for (let k = steps.length - 1; k >= 0; k--) {
			const el = [...document.querySelectorAll(steps[k].selector)].find(
				(node) => node.getClientRects().length && !node.closest(".hidden")
			);
			if (el) return { el, k };
		}
		return {};
	}

	advance(node) {
		if (!this.trip || this.trip.done) return;
		const { el, k } = this.find_target();
		if (!el || !el.contains(node)) return;
		this.trip.step = k + 1;
		if (this.trip.step >= this.trip_item().steps.length) {
			this.trip.done = true;
			this.tried[this.trip.id] = 1;
			localStorage.setItem(TRIED_KEY(), JSON.stringify(this.tried));
		}
		this.save_trip();
		setTimeout(() => this.place_hint());
	}

	place_hint() {
		if (!this.trip || !this.$ring) return;
		const item = this.trip_item();
		const { el, k } = this.trip.done ? {} : this.find_target();
		const mode = this.trip.done ? "done" : el ? "on" : "away";
		if (el && k > this.trip.step) this.trip.step = k;
		this.render_dock(mode, item);

		this.$ring.toggle(!!el);
		this.$tip.toggle(!!el);
		if (!el) return;

		if (this.shown !== el) {
			this.shown = el;
			el.scrollIntoView({ block: "center" });
		}
		const r = el.getBoundingClientRect();
		this.$ring.css({
			left: r.left - 4,
			top: r.top - 4,
			width: r.width + 8,
			height: r.height + 8,
		});
		const text = item.steps[k].text;
		if (this.$tip.text() !== text) this.$tip.text(text);

		const tip_h = this.$tip.outerHeight();
		const tip_w = this.$tip.outerWidth();
		const fits_below = r.bottom + 14 + tip_h < window.innerHeight - 90;
		this.$tip.css({
			left: Math.min(Math.max(12, r.left), window.innerWidth - tip_w - 12),
			top: fits_below ? r.bottom + 14 : r.top - 14 - tip_h,
		});
	}

	render_dock(mode, item) {
		const key = `${mode}:${this.trip.step}`;
		if (this.mode === key) return;
		this.mode = key;
		const status = {
			on: __("Trying it out, step {0} of {1}", [
				Math.min(this.trip.step + 1, item.steps.length),
				item.steps.length,
			]),
			away: __("Paused. Look around, your place is kept."),
			done: __("Done. Carry on here, or go back when you are ready."),
		}[mode];
		this.$dock.html(`
			<div class="whats-new-dock-text">
				<b>${frappe.utils.escape_html(item.title)}</b>
				<small>${status}</small>
			</div>
			${mode === "away" ? `<button class="es-button" data-action="resume">${__("Resume")}</button>` : ""}
			<button class="es-button" ${mode === "done" ? 'data-variant="solid"' : ""}
				data-action="back">${__("Back to What's New")}</button>
			<button class="es-button icon-btn" data-variant="ghost" data-action="stop"
				aria-label="${__("Stop and close")}">${frappe.utils.icon("x", "sm")}</button>`);
	}
}

frappe.ui.whats_new.tour = new WhatsNewTour();
