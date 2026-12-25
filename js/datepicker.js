/**
 * Calendar for `input[data-date="date|datetime"]`. No dependencies.
 *
 * The input stays a plain text field, because PostgreSQL also takes values such
 * as now() or infinity. Picking a day writes ISO text (YYYY-MM-DD, plus the time
 * for timestamps) and keeps a time zone offset that was already there.
 *
 * Keys in the grid: arrows move by day and week, Home/End to the ends of the
 * week, PageUp/PageDown by month (with Shift by year), Enter picks, Esc closes.
 */
(function () {
	'use strict';

	var cfg = window.PPAUI || {};
	var ISO = /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d:\d\d(?::\d\d(?:\.\d+)?)?))?\s*(Z|[+-]\d\d(?::?\d\d)?)?$/;
	var lang = document.documentElement.lang || 'en';
	var open = null;

	function text(key, fallback) {
		return cfg[key] || fallback;
	}

	function format(date, options) {
		try {
			return new Intl.DateTimeFormat(lang.replace('_', '-'), options).format(date);
		} catch (e) {
			return new Intl.DateTimeFormat('en', options).format(date);
		}
	}

	/* 0 = Sunday; Monday where the browser cannot tell */
	function firstWeekday() {
		try {
			var locale = new Intl.Locale(lang.replace('_', '-'));
			var info = locale.getWeekInfo ? locale.getWeekInfo() : locale.weekInfo;
			if (info) return info.firstDay % 7;
		} catch (e) {}
		return 1;
	}

	function day(y, m, d) {
		var date = new Date(2000, 0, 1);
		date.setFullYear(y, m, d); // years below 100 stay what they are
		return date;
	}

	function pad(n, size) {
		return ('000' + n).slice(-(size || 2));
	}

	function iso(date) {
		return pad(date.getFullYear(), 4) + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
	}

	function addMonths(date, n) {
		var target = day(date.getFullYear(), date.getMonth() + n, 1);
		var last = day(target.getFullYear(), target.getMonth() + 1, 0).getDate();
		target.setDate(Math.min(date.getDate(), last));
		return target;
	}

	function el(tag, className, content) {
		var node = document.createElement(tag);
		if (className) node.className = className;
		if (content !== undefined) node.textContent = content;
		return node;
	}

	function button(className, label, content) {
		var node = el('button', className, content);
		node.type = 'button';
		if (label) node.setAttribute('aria-label', label);
		return node;
	}

	/* A picked date is a literal: not NULL, and not an expression. */
	function markAsValue(input) {
		var row = input.closest('tr');
		if (!row) return;
		var kind = row.querySelector('select[name^="format"]');
		var isNull = row.querySelector('input[type="checkbox"][name^="nulls"]');
		if (kind) kind.value = 'VALUE';
		if (isNull) isNull.checked = false;
	}

	function write(input, value) {
		input.value = value;
		markAsValue(input);
		input.dispatchEvent(new Event('input', { bubbles: true }));
		input.dispatchEvent(new Event('change', { bubbles: true }));
	}

	function close(refocus) {
		if (!open) return;
		var picker = open;
		open = null;
		picker.root.remove();
		picker.trigger.setAttribute('aria-expanded', 'false');
		if (refocus) picker.trigger.focus();
	}

	function place() {
		if (!open) return;
		var at = open.trigger.getBoundingClientRect();
		var width = open.root.offsetWidth;
		var height = open.root.offsetHeight;
		var below = at.bottom + 4;
		var top = below + height <= window.innerHeight ? below : Math.max(4, at.top - height - 4);
		open.root.style.top = top + 'px';
		open.root.style.left = Math.max(4, Math.min(at.right - width, window.innerWidth - width - 4)) + 'px';
	}

	function render(focusDay) {
		var view = open.focused;
		var y = view.getFullYear(), m = view.getMonth();
		var start = day(y, m, 1);
		var lead = (start.getDay() - open.weekStart + 7) % 7;
		var today = iso(new Date());

		open.month.value = String(m);
		open.year.value = String(y);
		open.grid.setAttribute('aria-label', format(view, { month: 'long', year: 'numeric' }));
		open.body.textContent = '';

		var row;
		// six weeks every month, so the popover keeps its height
		for (var i = 0; i < 42; i++) {
			var date = day(y, m, 1 - lead + i);
			var value = iso(date);
			if (i % 7 === 0) row = open.body.appendChild(el('tr'));
			var cell = row.appendChild(el('td'));
			cell.setAttribute('role', 'gridcell');
			var pick = cell.appendChild(button('ppa-day', format(date, { dateStyle: 'full' }), date.getDate()));
			pick.setAttribute('data-value', value);
			pick.tabIndex = value === iso(view) ? 0 : -1;
			if (date.getMonth() !== m) pick.classList.add('is-outside');
			if (value === today) pick.setAttribute('aria-current', 'date');
			if (value === open.selected) cell.setAttribute('aria-selected', 'true');
		}
		if (focusDay) open.body.querySelector('[tabindex="0"]').focus();
	}

	function select(date) {
		var value = iso(date);
		if (open.time) {
			value += ' ' + (open.time.value || '00:00') + (open.time.value.length === 5 ? ':00' : '') + open.zone;
		}
		write(open.input, value);
		close(true);
	}

	function onGridKey(e) {
		var steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
		var at = open.focused;
		var column = (at.getDay() - open.weekStart + 7) % 7;
		var next = null;

		if (e.key in steps) next = day(at.getFullYear(), at.getMonth(), at.getDate() + steps[e.key]);
		else if (e.key === 'Home') next = day(at.getFullYear(), at.getMonth(), at.getDate() - column);
		else if (e.key === 'End') next = day(at.getFullYear(), at.getMonth(), at.getDate() + 6 - column);
		else if (e.key === 'PageUp') next = addMonths(at, e.shiftKey ? -12 : -1);
		else if (e.key === 'PageDown') next = addMonths(at, e.shiftKey ? 12 : 1);
		else return;

		e.preventDefault();
		open.focused = next;
		render(true);
	}

	function show(input, trigger) {
		var withTime = input.getAttribute('data-date') === 'datetime';
		var parsed = ISO.exec(input.value.trim());
		var current = parsed ? day(+parsed[1], +parsed[2] - 1, +parsed[3]) : null;

		var root = el('div', 'ppa-calendar');
		root.setAttribute('role', 'dialog');
		root.setAttribute('aria-label', text('choosedate', 'Choose date'));

		var head = root.appendChild(el('div', 'ppa-calendar-head'));
		var prev = head.appendChild(button('ppa-nav ppa-nav-prev', text('prevmonth', 'Previous month')));
		var month = head.appendChild(el('select', 'form-select form-select-sm'));
		month.setAttribute('aria-label', text('month', 'Month'));
		for (var i = 0; i < 12; i++) {
			var option = month.appendChild(el('option', '', format(day(2001, i, 1), { month: 'long' })));
			option.value = i;
		}
		var year = head.appendChild(el('input', 'form-control form-control-sm'));
		year.type = 'number';
		year.min = 1;
		year.max = 9999;
		year.setAttribute('aria-label', text('year', 'Year'));
		var next = head.appendChild(button('ppa-nav ppa-nav-next', text('nextmonth', 'Next month')));

		var grid = root.appendChild(el('table', 'ppa-calendar-grid'));
		grid.setAttribute('role', 'grid');
		var names = grid.appendChild(el('thead')).appendChild(el('tr'));
		var weekStart = firstWeekday();
		for (var d = 0; d < 7; d++) {
			// 2023-01-01 was a Sunday
			var sample = day(2023, 0, 1 + ((weekStart + d) % 7));
			var th = names.appendChild(el('th', '', format(sample, { weekday: 'short' })));
			th.scope = 'col';
			th.abbr = format(sample, { weekday: 'long' });
		}
		var body = grid.appendChild(el('tbody'));

		var foot = root.appendChild(el('div', 'ppa-calendar-foot'));
		var time = null;
		if (withTime) {
			time = foot.appendChild(el('input', 'form-control form-control-sm'));
			time.type = 'time';
			time.step = 1;
			time.value = parsed && parsed[4] ? parsed[4].split('.')[0] : '00:00:00';
			time.setAttribute('aria-label', text('time', 'Time'));
		}
		var today = foot.appendChild(button('btn btn-sm btn-outline-secondary', null, text('today', 'Today')));
		var clear = foot.appendChild(button('btn btn-sm btn-link', null, text('cleardate', 'Clear')));

		document.body.appendChild(root);
		open = {
			input: input, trigger: trigger, root: root, grid: grid, body: body, month: month, year: year,
			time: time, zone: parsed && parsed[5] ? parsed[5] : '', weekStart: weekStart,
			focused: current || new Date(), selected: current ? iso(current) : null
		};
		trigger.setAttribute('aria-expanded', 'true');

		prev.addEventListener('click', function () { open.focused = addMonths(open.focused, -1); render(false); });
		next.addEventListener('click', function () { open.focused = addMonths(open.focused, 1); render(false); });
		month.addEventListener('change', function () {
			open.focused = addMonths(open.focused, +month.value - open.focused.getMonth());
			render(false);
		});
		// Re-render only when the year really changes. A four digit year applies
		// as it is typed: waiting for blur would rebuild the grid in the middle
		// of the click on a day, and the click would be lost.
		var applyYear = function () {
			var y = parseInt(year.value, 10);
			if (!(y > 0 && y < 10000) || y === open.focused.getFullYear()) return;
			open.focused = addMonths(open.focused, (y - open.focused.getFullYear()) * 12);
			render(false);
		};
		year.addEventListener('input', function () { if (year.value.length === 4) applyYear(); });
		year.addEventListener('change', applyYear);
		body.addEventListener('click', function (e) {
			var pick = e.target.closest('.ppa-day');
			if (!pick) return;
			var p = pick.getAttribute('data-value').split('-');
			select(day(+p[0], +p[1] - 1, +p[2]));
		});
		body.addEventListener('keydown', onGridKey);
		today.addEventListener('click', function () { select(new Date()); });
		clear.addEventListener('click', function () { input.value = ''; input.dispatchEvent(new Event('change', { bubbles: true })); close(true); });
		root.addEventListener('keydown', function (e) {
			// Esc closes the calendar only, not the panel behind it
			if (e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
				close(true);
			} else if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
				e.preventDefault(); // do not submit the form from the year or time field
				if (e.target === time) select(open.focused); else year.dispatchEvent(new Event('change'));
			}
		});

		render(true);
		place();
	}

	function enhance(input) {
		if (input.ppaDate || input.disabled || input.readOnly) return;
		input.ppaDate = true;

		var group = el('span', 'ppa-date');
		var trigger = button('ppa-date-trigger', text('choosedate', 'Choose date'));
		trigger.title = text('choosedate', 'Choose date');
		trigger.setAttribute('aria-haspopup', 'dialog');
		trigger.setAttribute('aria-expanded', 'false');

		input.parentNode.insertBefore(group, input);
		group.appendChild(input);
		group.appendChild(trigger);

		trigger.addEventListener('click', function () {
			var same = open && open.trigger === trigger;
			close(false);
			if (!same) show(input, trigger);
		});
	}

	document.addEventListener('pointerdown', function (e) {
		if (open && !open.root.contains(e.target) && e.target !== open.trigger) close(false);
	});
	document.addEventListener('scroll', place, true);
	window.addEventListener('resize', place);

	document.addEventListener('DOMContentLoaded', function () {
		Array.prototype.forEach.call(document.querySelectorAll('input[data-date]'), enhance);
	});
})();
