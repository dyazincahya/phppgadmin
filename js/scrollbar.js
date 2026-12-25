/**
 * Overlay scrollbars for a scrolling element: `PPAScrollbar(element)`.
 * Used by the sidebar tree and by the offcanvas panels.
 *
 * The element still scrolls natively, so wheel, keyboard and scrollIntoView
 * behave as before; only the scrollbars are drawn here. Touch devices keep
 * their own, and so does a browser without JavaScript. No dependencies.
 */
window.PPAScrollbar = function (view) {
	'use strict';

	if (!view || view.ppaScrollbar || !window.matchMedia('(pointer: fine)').matches) return;
	view.ppaScrollbar = true;

	var MIN_THUMB = 24;
	var pending = false;
	var fade = null;

	document.documentElement.classList.add('ppa-scrollbar');
	view.classList.add('ppa-scroll-view');

	var axes = [
		{ name: 'y', client: 'clientHeight', full: 'scrollHeight', scroll: 'scrollTop', size: 'height', point: 'clientY', edge: 'top' },
		{ name: 'x', client: 'clientWidth', full: 'scrollWidth', scroll: 'scrollLeft', size: 'width', point: 'clientX', edge: 'left' }
	];

	function metrics(axis) {
		var client = view[axis.client];
		var full = view[axis.full];
		var rail = axis.rail[axis.client];
		var thumb = Math.max(MIN_THUMB, Math.round(rail * client / full));
		return { client: client, full: full, thumb: thumb, track: rail - thumb, range: full - client };
	}

	function update() {
		pending = false;
		axes.forEach(function (axis) {
			var scrollable = view[axis.full] - view[axis.client] > 1;
			axis.rail.hidden = !scrollable;
			if (!scrollable) return;
			var m = metrics(axis);
			var at = m.track * view[axis.scroll] / m.range;
			axis.thumb.style[axis.size] = m.thumb + 'px';
			axis.thumb.style.transform = axis.name === 'y' ? 'translateY(' + at + 'px)' : 'translateX(' + at + 'px)';
		});
	}

	function schedule() {
		if (pending) return;
		pending = true;
		window.requestAnimationFrame(update);
	}

	function flash() {
		document.documentElement.classList.add('ppa-scrolling');
		window.clearTimeout(fade);
		fade = window.setTimeout(function () {
			document.documentElement.classList.remove('ppa-scrolling');
		}, 800);
	}

	axes.forEach(function (axis) {
		var rail = axis.rail = document.createElement('div');
		var thumb = axis.thumb = document.createElement('div');
		rail.className = 'ppa-rail ppa-rail-' + axis.name;
		rail.setAttribute('aria-hidden', 'true');
		thumb.className = 'ppa-thumb';
		rail.appendChild(thumb);
		view.parentNode.appendChild(rail);

		var start = null;
		rail.addEventListener('pointerdown', function (e) {
			if (e.button !== 0) return;
			e.preventDefault();
			if (e.target === thumb) {
				start = { point: e[axis.point], scroll: view[axis.scroll] };
				thumb.setPointerCapture(e.pointerId);
				rail.classList.add('is-dragging');
				return;
			}
			// a click beside the thumb moves one page towards it
			var before = e[axis.point] < thumb.getBoundingClientRect()[axis.edge];
			view[axis.scroll] += (before ? -1 : 1) * view[axis.client];
		});
		thumb.addEventListener('pointermove', function (e) {
			if (!start) return;
			var m = metrics(axis);
			if (m.track > 0) view[axis.scroll] = start.scroll + (e[axis.point] - start.point) * m.range / m.track;
		});
		thumb.addEventListener('lostpointercapture', function () {
			start = null;
			rail.classList.remove('is-dragging');
		});
		rail.addEventListener('wheel', function (e) {
			e.preventDefault();
			view.scrollTop += e.deltaY;
			view.scrollLeft += e.deltaX;
		}, { passive: false });
	});

	view.addEventListener('scroll', function () { schedule(); flash(); }, { passive: true });
	window.addEventListener('resize', schedule);
	// tree nodes load and unfold long after the page does
	new MutationObserver(schedule).observe(view, { subtree: true, childList: true, attributes: true });
	view.addEventListener('load', schedule, true); // late icons change the width
	update();
};

// the sidebar; panels call this once they have built their scroll area
document.addEventListener('DOMContentLoaded', function () {
	window.PPAScrollbar(document.getElementById('ppa-scroll'));
});
