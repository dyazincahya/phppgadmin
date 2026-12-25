/**
 * Inline copy: a small button next to a value.
 *
 * The server prints `.ppa-copy-btn[data-copy]` (Misc::copyable). Definitions in
 * `<pre>` blocks get the same button here. No dependencies.
 */
(function () {
	'use strict';

	var cfg = window.PPAUI || {};
	var COPIED_MS = 1500;
	var live = null;

	/* navigator.clipboard needs https or localhost; plain http uses the old way */
	function copy(text) {
		if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);

		return new Promise(function (resolve, reject) {
			var area = document.createElement('textarea');
			area.value = text;
			area.style.position = 'fixed';
			area.style.opacity = '0';
			document.body.appendChild(area);
			area.select();
			var ok = document.execCommand('copy');
			document.body.removeChild(area);
			if (ok) resolve(); else reject();
		});
	}

	function announce(text) {
		if (!live) {
			live = document.createElement('div');
			live.className = 'visually-hidden';
			live.setAttribute('role', 'status');
			document.body.appendChild(live);
		}
		live.textContent = '';
		window.setTimeout(function () { live.textContent = text; }, 50);
	}

	function copied(button) {
		button.classList.add('is-copied');
		button.setAttribute('data-feedback', cfg.copied || 'Copied');
		announce(cfg.copied || 'Copied');
		window.clearTimeout(button.ppaTimer);
		button.ppaTimer = window.setTimeout(function () {
			button.classList.remove('is-copied');
			button.removeAttribute('data-feedback');
		}, COPIED_MS);
	}

	// capture phase: the button may sit inside a clickable row
	document.addEventListener('click', function (e) {
		var button = e.target.closest ? e.target.closest('.ppa-copy-btn') : null;
		if (!button) return;
		e.preventDefault();
		e.stopPropagation();

		var source = button.getAttribute('data-copy');
		if (source === null) source = button.previousElementSibling.textContent;
		copy(source).then(function () { copied(button); }, function () {});
	}, true);

	document.addEventListener('DOMContentLoaded', function () {
		Array.prototype.forEach.call(document.querySelectorAll('pre.data, td > pre'), function (pre) {
			if (pre.closest('.ppa-copy, .ppa-copy-block')) return;

			var block = document.createElement('div');
			var button = document.createElement('button');
			block.className = 'ppa-copy-block';
			button.type = 'button';
			button.className = 'ppa-copy-btn';
			button.title = cfg.copy || 'Copy';
			button.setAttribute('aria-label', cfg.copy || 'Copy');

			pre.parentNode.insertBefore(block, pre);
			block.appendChild(pre);
			block.appendChild(button);
		});
	});
})();
