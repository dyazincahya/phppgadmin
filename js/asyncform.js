/**
 * Loading indicators and asynchronous form submission.
 *
 * Long running operations (export, import) are submitted through a hidden
 * iframe so the current page stays responsive while the server works. SQL
 * imports marked with data-import-stream use XMLHttpRequest to display progress
 * events in the log modal while the request is still running.
 *
 * Forms opt in through data attributes:
 *
 *   data-loading=""            show the loading overlay while the form
 *                              navigates its own frame, and disable the
 *                              submit buttons
 *   data-loading-blur=""       also hide the overlay (and re-enable the
 *                              buttons) when the window loses focus, for
 *                              forms that navigate a different frame (eg. the
 *                              SQL editor popup)
 *   data-async="import"        submit through a hidden iframe and show the
 *                              returned result in a modal
 *   data-import-stream         use XMLHttpRequest for live SQL import progress
 *   data-async="export"        submit through a hidden iframe; show the dump
 *                              as text, or let the browser download it
 */
(function ($) {
	'use strict';

	var cfg = window.PPAAsync || {};
	var FRAME_NAME = 'ppa_async_frame';
	var $frame = null;
	var $overlay = null;
	var $importOverlay = null;
	var $importContent = null;
	var $importClose = null;
	var importReturnFocus = null;

	function msg(key, fallback) {
		return (cfg[key] !== undefined && cfg[key] !== '') ? cfg[key] : fallback;
	}

	function ensureOverlay() {
		if ($overlay) return $overlay;
		$overlay = $(
			'<div id="ppa-loading-overlay" role="status" aria-live="polite">' +
				'<div class="ppa-loading-box">' +
					'<span class="ppa-loading-spinner" aria-hidden="true"></span>' +
					'<span class="ppa-loading-text"></span>' +
				'</div>' +
			'</div>'
		).css('display', 'none').appendTo('body');
		return $overlay;
	}

	function showOverlay(message) {
		ensureOverlay().find('.ppa-loading-text').text(message || msg('loading', 'Loading...'));
		$overlay.css('display', 'flex');
	}

	function hideOverlay() {
		if ($overlay) $overlay.css('display', 'none');
	}

	function ensureFrame() {
		if ($frame) return $frame;
		$frame = $('<iframe name="' + FRAME_NAME + '" id="ppa-async-frame" ' +
			'style="display:none;width:0;height:0;border:0;" title=""></iframe>').appendTo('body');
		return $frame;
	}

	function resultBox($form) {
		var $box = $('#ppa-async-result');
		if (!$box.length) {
			$box = $('<div id="ppa-async-result" class="ppa-async-result"></div>').hide();
			$form.after($box);
		}
		return $box;
	}

	function ensureImportDialog() {
		if ($importOverlay) return;
		$importOverlay = $(
			'<div id="ppa-import-overlay" aria-hidden="true">' +
				'<div id="ppa-import-dialog" role="dialog" aria-modal="true" ' +
					'aria-labelledby="ppa-import-title" tabindex="-1">' +
					'<div id="ppa-import-head">' +
						'<h2 id="ppa-import-title"></h2>' +
						'<button id="ppa-import-close" type="button">&#10005;</button>' +
					'</div>' +
					'<div id="ppa-import-content" aria-live="polite" aria-atomic="false"></div>' +
				'</div>' +
			'</div>'
		).appendTo('body');
		$importContent = $importOverlay.find('#ppa-import-content');
		$importClose = $importOverlay.find('#ppa-import-close');
		$importOverlay.find('#ppa-import-title').text(msg('importLog', 'Import log'));
		$importClose.attr('aria-label', msg('close', 'Close'));
		$importClose.attr('title', msg('close', 'Close'));

		$importClose.on('click', closeImportDialog);
		$importOverlay.on('click', function (e) {
			if (e.target === $importOverlay[0]) closeImportDialog();
		});
		$(document).on('keydown.ppaImport', function (e) {
			if (!$importOverlay || $importOverlay.css('display') === 'none') return;
			if (e.key === 'Escape') {
				e.preventDefault();
				closeImportDialog();
				return;
			}
			if (e.key !== 'Tab') return;
			var $focusable = $importOverlay.find('button:visible');
			if (!$focusable.length) return;
			if (e.shiftKey && document.activeElement === $focusable[0]) {
				e.preventDefault();
				$focusable[$focusable.length - 1].focus();
			} else if (!e.shiftKey && document.activeElement === $focusable[$focusable.length - 1]) {
				e.preventDefault();
				$focusable[0].focus();
			}
		});
	}

	function closeImportDialog() {
		if (!$importOverlay) return;
		$importOverlay.hide().attr('aria-hidden', 'true');
		$('body').removeClass('ppa-import-open');
		if (importReturnFocus && document.documentElement.contains(importReturnFocus))
			importReturnFocus.focus();
	}

	function showImportDialog(html) {
		ensureImportDialog();
		var wasHidden = $importOverlay.css('display') === 'none';
		if (wasHidden) importReturnFocus = document.activeElement;
		$importContent.html(html);
		$importOverlay.css('display', 'flex').attr('aria-hidden', 'false');
		$('body').addClass('ppa-import-open');
		if (wasHidden) $importClose.focus();
	}

	function startImportProgress() {
		showImportDialog(
			'<div id="ppa-import-status-row">' +
				'<span id="ppa-import-spinner" class="ppa-loading-spinner" aria-hidden="true"></span>' +
				'<p id="ppa-import-status" role="status" aria-live="polite">' +
				escapeHtml(msg('importProgress', '')) + '</p>' +
			'</div>' +
			'<div id="ppa-import-log" aria-live="polite" aria-atomic="false"></div>'
		);
	}

	function setImportStatus(message) {
		$importContent.find('#ppa-import-status').text(message);
	}

	function setImportBusy(busy) {
		$importContent.find('#ppa-import-spinner').toggle(busy);
	}

	function appendImportLog(message, className) {
		var line = document.createElement('div');
		if (className) line.className = className;
		line.textContent = message;
		$importContent.find('#ppa-import-log').append(line);
		$importContent.scrollTop($importContent[0].scrollHeight);
	}

	function handleImportStreamEvent(event) {
		if (!event || !event.type) return;

		if (event.type === 'statement') {
			setImportStatus(event.message || '');
			appendImportLog(event.message || '', 'ppa-import-statement');
			if (event.sql) {
				var sql = document.createElement('pre');
				sql.className = 'ppa-import-sql';
				sql.textContent = event.sql;
				$importContent.find('#ppa-import-log').append(sql);
			}
		} else if (event.type === 'copy_progress') {
			setImportStatus(event.message || '');
			appendImportLog(event.message || '', 'ppa-import-progress');
		} else if (event.type === 'result' || event.type === 'info') {
			appendImportLog(event.message || '');
		} else if (event.type === 'error') {
			appendImportLog(event.message || msg('importError', ''), 'ppa-import-error');
		} else if (event.type === 'complete') {
			setImportStatus(event.message || '');
			appendImportLog(event.message || '');
		} else if (event.type === 'reload' && window.top.frames && window.top.frames.browser) {
			window.top.frames.browser.location.reload();
		}

		$importContent.scrollTop($importContent[0].scrollHeight);
	}

	function startImportRequest($form) {
		var xhr = new XMLHttpRequest();
		var formData = new FormData($form[0]);
		var receivedLength = 0;
		var pending = '';
		var streamError = false;
		var ended = false;

		formData.delete('ppa_async');
		formData.append('ppa_async', 'stream');

		function handleLine(line) {
			if (!line) return;
			try {
				var event = JSON.parse(line);
				if (event.type === 'end') ended = true;
				handleImportStreamEvent(event);
			}
			catch (e) {
				streamError = true;
			}
		}

		function readEvents() {
			var chunk = xhr.responseText.substring(receivedLength);
			receivedLength = xhr.responseText.length;
			pending += chunk;

			var newline;
			while ((newline = pending.indexOf('\n')) !== -1) {
				handleLine(pending.substring(0, newline));
				pending = pending.substring(newline + 1);
			}
		}

		function finishRequest() {
			readEvents();
			if (pending.trim()) handleLine(pending);

			if (xhr.status < 200 || xhr.status >= 300)
				appendImportLog(msg('importHttpError', '').replace('%s', xhr.status), 'ppa-import-error');
			else if (streamError)
				appendImportLog(msg('importStreamError', ''), 'ppa-import-error');
			else if (!ended)
				appendImportLog(msg('importIncomplete', ''), 'ppa-import-error');

			$form.find('input[type="file"]').val('');
			setImportBusy(false);
			finish($form);
		}

		xhr.upload.onprogress = function (event) {
			if (event.lengthComputable) {
				var percent = Math.round(event.loaded * 100 / event.total);
				setImportStatus(msg('importUploadProgress', '').replace('%s', percent));
			}
		};
		xhr.upload.onload = function () {
			setImportStatus(msg('importUploadComplete', ''));
		};
		xhr.onreadystatechange = function () {
			if (xhr.readyState === 3) readEvents();
		};
		xhr.onprogress = readEvents;
		xhr.onload = finishRequest;
		xhr.onerror = function () {
			appendImportLog(msg('importNetworkError', ''), 'ppa-import-error');
			$form.find('input[type="file"]').val('');
			setImportBusy(false);
			finish($form);
		};
		xhr.onabort = function () {
			appendImportLog(msg('importAborted', ''), 'ppa-import-error');
			$form.find('input[type="file"]').val('');
			setImportBusy(false);
			finish($form);
		};

		try {
			xhr.open('POST', $form.attr('action') || window.location.href, true);
			xhr.send(formData);
		}
		catch (error) {
			appendImportLog(error.message || msg('importNetworkError', ''), 'ppa-import-error');
			$form.find('input[type="file"]').val('');
			setImportBusy(false);
			finish($form);
		}
	}

	function escapeHtml(str) {
		return String(str).replace(/[&<>"']/g, function (c) {
			return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
		});
	}

	function setBusy($form, busy) {
		$form.find(':submit').prop('disabled', busy);
	}

	function finish($form) {
		hideOverlay();
		setBusy($form, false);
		$form.removeAttr('target');
	}

	// An export whose output is a file (download / gzipped) is handed over to
	// the browser instead of being rendered inside the frame.
	function isFileDownload($form) {
		return ($form.find('input[name="output"]:checked').val() || 'show') !== 'show';
	}

	function onFrameLoad(mode, $form) {
		finish($form);

		var doc = null;
		try {
			doc = $frame[0].contentDocument ||
				($frame[0].contentWindow && $frame[0].contentWindow.document);
		}
		catch (e) {
			doc = null;
		}
		if (mode === 'import')
			$form.find('input[type="file"]').val('');
		if (!doc || !doc.body) return;

		if (mode === 'import') {
			$(doc.body.querySelectorAll('script')).remove();
			showImportDialog(doc.body.innerHTML);
			return;
		}

		// Export: only "show" output has something to display, downloads are
		// handled by the browser through the Content-Disposition header.
		var output = $form.find('input[name="output"]:checked').val() || 'show';
		if (output === 'show') {
			var text = doc.body.textContent || doc.body.innerText || '';
			showImportDialog('<pre class="ppa-export-output">' + escapeHtml(text) + '</pre>');
			$importOverlay.find('#ppa-import-title').text(msg('exportResult', 'Export output'));
		}
	}

	$(function () {
		ensureOverlay();
		ensureFrame();

		// Plain loading indicator for forms that navigate their own frame.
		$('form[data-loading]').each(function () {
			var $form = $(this);
			var message = $form.attr('data-loading');
			$form.on('submit', function () {
				showOverlay(message);
				setBusy($form, true);
				if ($form.is('[data-loading-blur]')) {
					$(window).one('blur', function () {
						hideOverlay();
						setBusy($form, false);
					});
				}
			});
		});

		// Asynchronous export / import through a hidden iframe.
		$('form[data-async]').each(function () {
			var $form = $(this);
			var mode = $form.attr('data-async');
			$form.on('submit', function (e) {
				if (mode === 'import') {
					var fileInput = $form.find('input[type="file"]')[0];
					if (fileInput && !fileInput.value) {
						e.preventDefault();
						fileInput.focus();
						return false;
					}
				}

				var liveImport = mode === 'import' && $form.is('[data-import-stream]');
				if (liveImport) {
					e.preventDefault();
					startImportProgress();
					setBusy($form, true);
					startImportRequest($form);
					return false;
				}

				showOverlay();
				setBusy($form, true);

				if ($form.data('ppaTimer')) {
					clearTimeout($form.data('ppaTimer'));
					$form.removeData('ppaTimer');
				}

				// Ask the endpoint for a bare result fragment when importing.
				if (mode === 'import' && !$form.find('input[name="ppa_async"]').length) {
					$form.append('<input type="hidden" name="ppa_async" value="1" />');
				}

				var $f = ensureFrame();
				$f.off('load.ppaAsync').on('load.ppaAsync', function () {
					onFrameLoad(mode, $form);
				});
				$form.attr('target', FRAME_NAME);

				// A file download is handed over to the browser instead of
				// being rendered inside the frame, so the load event is not
				// guaranteed; release the page once the download has started.
				if (mode === 'export' && isFileDownload($form)) {
					$form.data('ppaTimer', setTimeout(finish, 1500, $form));
				}
			});
		});
	});
})(jQuery);
