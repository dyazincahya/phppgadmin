/**
 * Dialogs for the SQL tools and for create/read/update/delete actions.
 *
 * The page to run is loaded in an iframe so the server side stays unchanged
 * (validation, multi-step forms and CSRF behave as on a full page):
 *  - confirmations (drop, empty, delete, vacuum ...) open in a Bootstrap modal
 *  - forms (create, alter, edit, insert ...) open in a Bootstrap offcanvas
 *  - short object details (sequence, function, role, column, privileges ...)
 *    clicked in a list open in the same offcanvas, without leaving the list
 *  - export and import open in a modal of their own
 *  - the SQL editor, object finder and history open in a large modal
 *
 * A frame stays hidden behind a spinner until its page is styled and laid out,
 * also while it navigates, so no half-built page is ever seen.
 *
 * When an action finishes, the panel closes, the page behind it is refreshed
 * and the server's message is shown as a toast. Modified clicks (new tab) and
 * browsers without JavaScript keep getting the full page.
 */
(function ($) {
	'use strict';

	var cfg = window.PPASQL = window.PPASQL || {};
	var FLASH_KEY = 'ppa_flash';
	var CONFIRM = /^(confirm_(drop\w*|empty|vacuum|analyze|reindex|cluster|enable|disable|cluster_index)|confdelrow|confdelautovac|confclearhistory|confdelhistory|drop|dropconfig|dropdict|dropmapping)$/;
	var FORM = /^(create\w*|wiz_create|confcreatelike|confirm_alter|confirm_setval|confchangepassword|alter\w*|edit|confeditrow|confinsertrow|confeditautovac|add_\w+|addmapping)$/;
	// Small objects only: tables, views and schemas are full pages of their own.
	var DETAIL = /(^|\/)redirect\.php\?(?=(.*&)?subject=(role|function|aggregate)(&|$))(.*&)?action=properties(&|$)|(^|\/)(sequences|functions|types|domains|roles|groups|aggregates|operators)\.php\?(.*&)?action=properties(&|$)|(^|\/)(colproperties|privileges)\.php\?(?!(.*&)?action=)/;
	var TRANSFER = /[?&]action=(export|import)(&|$)|(^|\/)dataexport\.php\?/;
	var panels = {};

	// A page shown inside a CRUD panel drops its navigation chrome.
	// Read the frame element: the SQL tools rename their window.
	var host = window.frameElement;
	var frameName = host && host.classList.contains('ppa-frame') ? host.name : '';
	var inPanel = /^ppa_(confirm|form|transfer)_frame$/.test(frameName);
	if (inPanel) document.documentElement.classList.add('ppa-in-panel');
	if (frameName === 'ppa_sql_frame') document.documentElement.classList.add('ppa-in-tool');

	/* The buttons that act on a panel's page: its submit row, else its links. */
	function panelActions() {
		var $last = $('form input[type="submit"]').filter(function () {
			return !$(this).closest('#multi_form, .input-group').length;
		}).last();
		if (!$last.length) return $('ul.navlink').last();

		var $host = $last.parent();
		if ($host.is('form'))
			return $('<p></p>').appendTo($host).append($host.children('input[type="submit"]'));
		return $host.is('p, div') ? $host : $();
	}

	/*
	 * In the offcanvas the actions become a footer that stays at the bottom and
	 * everything else scrolls above it, sideways too for wide tables.
	 */
	function layoutPanel() {
		var $footer = panelActions().addClass('ppa-panel-footer');
		if (frameName === 'ppa_confirm_frame') return;

		var root = document.documentElement;
		var view = document.createElement('div');
		view.id = 'ppa-scroll';
		while (document.body.firstChild) view.appendChild(document.body.firstChild);
		document.body.appendChild(view);
		root.classList.add('ppa-panel-form');

		if ($footer.length) {
			new ResizeObserver(function () {
				root.style.setProperty('--ppa-footer', $footer.outerHeight() + 'px');
			}).observe($footer[0]);
		}
		window.PPAScrollbar(view);
	}

	function msg(key, fallback) {
		return cfg[key] ? cfg[key] : fallback;
	}

	function actionOf(url) {
		var m = /[?&]action=([a-z_]+)/i.exec(url || '');
		return m ? m[1] : '';
	}

	function kindOf(action) {
		if (CONFIRM.test(action)) return 'confirm';
		if (FORM.test(action)) return 'form';
		return null;
	}

	/* ------------------------------------------------------------ panels */

	function build(kind) {
		if (panels[kind]) return panels[kind];

		var offcanvas = kind === 'form';
		var frameName = 'ppa_' + kind + '_frame';
		var head = '<h2 class="' + (offcanvas ? 'offcanvas-title' : 'modal-title') + ' fs-6 fw-semibold" id="ppa-' + kind + '-title"></h2>' +
			'<button type="button" class="btn-close" data-bs-dismiss="' + (offcanvas ? 'offcanvas' : 'modal') + '"></button>';
		var body = '<iframe class="ppa-frame" name="' + frameName + '" title=""></iframe>' +
			'<div class="ppa-frame-loading" role="status"><span class="spinner-border spinner-border-sm text-primary"></span><span></span></div>';

		var html = offcanvas
			? '<div class="offcanvas offcanvas-end ppa-offcanvas" tabindex="-1" aria-labelledby="ppa-form-title">' +
				'<div class="offcanvas-header border-bottom">' + head + '</div>' +
				'<div class="offcanvas-body p-0 position-relative">' + body + '</div></div>'
			: '<div class="modal fade ppa-modal-' + kind + '" tabindex="-1" aria-labelledby="ppa-' + kind + '-title">' +
				'<div class="modal-dialog ' + ({ sql: 'modal-dialog-centered modal-xl', transfer: 'modal-dialog-centered modal-lg' }[kind] || 'modal-dialog-centered') + '">' +
				'<div class="modal-content overflow-hidden"><div class="modal-header py-2">' + head + '</div>' +
				'<div class="modal-body p-0 position-relative">' + body + '</div></div></div></div>';

		var $el = $(html).appendTo('body');
		$el.find('.btn-close').attr('aria-label', msg('close', 'Close'));
		$el.find('.ppa-frame-loading span:last').text((window.PPAAsync && window.PPAAsync.loading) || 'Loading...');

		var panel = panels[kind] = {
			kind: kind,
			$el: $el,
			$frame: $el.find('iframe'),
			$title: $el.find('[id$="-title"]'),
			$loading: $el.find('.ppa-frame-loading'),
			ui: offcanvas ? new bootstrap.Offcanvas($el[0]) : new bootstrap.Modal($el[0]),
			loads: 0,
			dirty: false,
			done: false
		};

		panel.$frame.on('load', function () { loaded(panel); });
		$el.on('shown.bs.modal', function () {
			panel.shown = true;
			reveal(panel);
		});
		$el.on(offcanvas ? 'hidden.bs.offcanvas' : 'hidden.bs.modal', function () {
			panel.shown = false;
			closed(panel);
		});
		return panel;
	}

	function show(kind, title, detailUrl) {
		var panel = build(kind);
		panel.detailUrl = detailUrl || null;
		panel.submitted = null;
		panel.loads = 0;
		panel.dirty = false;
		panel.done = false;
		panel.$title.text(title || '');
		busy(panel);
		panel.$frame.css('height', '');
		panel.ui.show();
		return panel;
	}

	function busy(panel) {
		panel.ready = false;
		panel.$frame.removeClass('is-ready');
		panel.$loading.removeClass('d-none');
	}

	function ready(panel) {
		panel.ready = true;
		reveal(panel);
	}

	// a modal can only be measured once it is on screen
	function reveal(panel) {
		if (!panel.ready || panel.done || (panel.kind !== 'form' && !panel.shown)) return;
		fit(panel);
		panel.$frame.addClass('is-ready');
		panel.$loading.addClass('d-none');
	}

	function closed(panel) {
		busy(panel);
		panel.$frame.attr('src', 'about:blank');
		var refresh = panel.dirty;
		if (panel.kind === 'sql' && cfg.refreshDetailOnClose === true) refresh = true;
		cfg.refreshDetailOnClose = false;
		if (refresh && !panel.done) reload();
	}

	// replace() so that a page reached by POST is not submitted again
	function reload() {
		window.location.replace(window.location.href);
	}

	/* The action is over: refresh what is behind the panel and say what happened. */
	function finish(panel, doc) {
		var text = $(doc).find('.message').map(function () { return $.trim($(this).text()); }).get().join(' ');
		if (text) {
			try { sessionStorage.setItem(FLASH_KEY, text); } catch (e) {}
		}
		panel.done = true;
		panel.ui.hide();

		// The result page names the list it belongs to in its active tab. When
		// that differs from the current page (e.g. the open object was dropped)
		// go there instead of reloading.
		var tab = doc.querySelector('.tabs .nav-link.active');
		if (tab && objectChanged(panel, new URL(tab.href))) window.location.assign(tab.href);
		else reload();
	}

	function objectChanged(panel, result) {
		var here = new URL(window.location.href);
		if (result.pathname !== here.pathname)
			return /^(drop|yes)$/.test(panel.submitted);
		// renamed: the list is the same, the object in its address is not
		return ['schema', 'table', 'view'].some(function (key) {
			var before = here.searchParams.get(key), after = result.searchParams.get(key);
			return before !== null && after !== null && before !== after;
		});
	}

	function loaded(panel) {
		var doc, url;
		try {
			doc = panel.$frame[0].contentDocument;
			url = doc.location.href;
		} catch (e) { return; }
		if (url === 'about:blank') return;

		$(doc.defaultView).on('pagehide', function () { busy(panel); });
		$(doc).on('keydown', function (e) {
			// something inside (import log, calendar) may have used the key
			if (e.key === 'Escape' && !e.originalEvent.defaultPrevented && !$(doc.body).hasClass('ppa-import-open'))
				panel.ui.hide();
		});

		if (panel.kind === 'sql') {
			// results appear in the page behind, so get out of their way
			var leave = function () { setTimeout(function () { panel.ui.hide(); }, 0); };
			$(doc).on('submit', 'form[target="detail"]', leave).on('click', 'a[target="detail"]', leave);
			ready(panel);
			return;
		}
		if (panel.kind === 'transfer') {
			$(doc).find('form[data-async="import"]').on('submit', function () { panel.dirty = true; });
			ready(panel);
			return;
		}

		panel.loads++;
		var $doc = $(doc);
		var $cancel = $doc.find('input[type="submit"][name="cancel"], input[type="submit"][name="no"]');
		var failed = $doc.find('.error').length > 0;
		var hasForm = $doc.find('input[type="submit"]').length > 0;

		if (panel.detailUrl) {
			detailLoaded(panel, doc, $cancel, failed);
			ready(panel);
			return;
		}

		$doc.find('input[type="submit"]').on('click', function () {
			panel.submitted = this.name || 'ok';
		});

		if (!failed && !$cancel.length && (panel.loads > 1 || !hasForm)) {
			finish(panel, doc);
			return;
		}

		// e.g. "insert and repeat": still in the form, but data already changed
		if (panel.loads > 1 && $doc.find('.message').length && $doc.find('input[name="insertandrepeat"]').length)
			panel.dirty = true;

		$cancel.on('click', function (e) {
			e.preventDefault();
			panel.ui.hide();
		});

		ready(panel);
	}

	/* A confirmation is as tall as its content. Nothing can be measured while
	   the modal is still hidden, so this also runs once it has been shown. */
	function fit(panel) {
		if (panel.kind !== 'confirm') return;
		var doc = panel.$frame[0].contentDocument;
		var height = doc && doc.body ? doc.body.scrollHeight : 0;
		if (height > 0) panel.$frame.height(Math.min(height, Math.round(window.innerHeight * 0.7)));
	}

	/*
	 * A detail panel stays open: actions started inside it (alter, grant,
	 * next value ...) show their result there. Only dropping closes it.
	 */
	function detailLoaded(panel, doc, $cancel, failed) {
		var $doc = $(doc);
		$doc.find('input[type="submit"]').on('click', function () {
			panel.submitted = this.name || 'ok';
		});

		if ($cancel.length) {
			$cancel.on('click', function (e) {
				e.preventDefault();
				panel.submitted = null;
				panel.$frame.attr('src', panel.detailUrl);
			});
			return;
		}

		var submitted = panel.submitted;
		if (!failed && /^(drop|yes)$/.test(submitted)) finish(panel, doc);
		else if (submitted || (panel.loads > 1 && $doc.find('.message').length)) panel.dirty = true;
		panel.submitted = null;
	}

	/* ------------------------------------------------------------- flash */

	function showFlash() {
		var text;
		try {
			text = sessionStorage.getItem(FLASH_KEY);
			sessionStorage.removeItem(FLASH_KEY);
		} catch (e) {}
		if (!text) return;

		var $toast = $('<div class="toast-container position-fixed top-0 end-0 p-3">' +
			'<div class="toast text-bg-dark border-0" role="status" aria-live="polite"><div class="d-flex">' +
			'<div class="toast-body"></div>' +
			'<button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>' +
			'</div></div></div>').appendTo('body');
		$toast.find('.toast-body').text(text);
		$toast.find('.btn-close').attr('aria-label', msg('close', 'Close'));
		new bootstrap.Toast($toast.find('.toast')[0], { delay: 5000 }).show();
	}

	/* ------------------------------------------------------------ events */

	cfg.markDetailRefreshOnClose = function () {
		cfg.refreshDetailOnClose = true;
	};

	if (inPanel) {
		$(layoutPanel);
		return;
	}

	$(function () {
		// the sidebar tree has no room for panels
		if (document.body.classList.contains('browser')) return;

		showFlash();

		$(document).on('submit', '#multi_form', function () {
			var $form = $(this);
			var $selected = $form.find('select[name="action"] option:selected');
			if (kindOf($selected.val()) !== 'confirm') {
				$form.removeAttr('target');
				return;
			}
			show('confirm', $.trim($selected.text()));
			$form.attr('target', 'ppa_confirm_frame');
		});

		// a button that only leads to "are you sure?", e.g. on the Admin tab
		$(document).on('submit', 'form[data-ppa-confirm]', function () {
			show('confirm', this.getAttribute('data-ppa-confirm'));
			this.target = 'ppa_confirm_frame';
		});

		$(document).on('click', 'a[href]', function (e) {
			if (e.which > 1 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;

			var $link = $(this);
			var href = $link.attr('href');
			var isTool = $link.is('#toplink_sql, #toplink_find, #toplink_history');
			var isDetail = !isTool && DETAIL.test(href) && $link.closest('.ppa-list').length > 0;
			var kind = isTool ? 'sql' : (isDetail ? 'form' : (TRANSFER.test(href) ? 'transfer' : kindOf(actionOf(href))));
			if (!kind || (!isTool && $link.attr('target'))) return;

			e.preventDefault();
			// a "Privileges" button alone would not say which object it is about
			var title = $.trim($link.text());
			if (isDetail && $link.hasClass('ppa-action'))
				title += ': ' + $.trim($link.closest('tr').find('td:not(:has(input))').first().text());
			show(kind, title, isDetail ? href : null).$frame.attr('src', href);
		});
	});
})(jQuery);
