<?php

	/**
	 * List extra information on a table
	 *
	 * $Id: info.php,v 1.14 2007/05/28 17:30:32 ioguix Exp $
	 */

	// Include application functions
	include_once('./libraries/lib.inc.php');

	$action = (isset($_REQUEST['action'])) ? $_REQUEST['action'] : '';

	/**
	 * List all the information on the table
	 */
	function doDefault($msg = '') {
		global $data, $misc;
		global $lang;

		$misc->printTrail('table');
		$misc->printTabs('table','info');
		$misc->printMsg($msg);

		// common params for printVal
		$shownull = array('null' => true);

		// Fetch info
		$referrers = $data->getReferrers($_REQUEST['table']);
		$parents = $data->getTableParents($_REQUEST['table']);
		$children = $data->getTableChildren($_REQUEST['table']);
		$tablestatstups = $data->getStatsTableTuples($_REQUEST['table']);
		$tablestatsio = $data->getStatsTableIO($_REQUEST['table']);
		$indexstatstups = $data->getStatsIndexTuples($_REQUEST['table']);
		$indexstatsio = $data->getStatsIndexIO($_REQUEST['table']);
        
		// Check that there is some info
		if (($referrers === -99 || ($referrers !== -99 && $referrers->recordCount() == 0)) 
				&& $parents->recordCount() == 0 && $children->recordCount() == 0
				&& ($tablestatstups->recordCount() == 0 && $tablestatsio->recordCount() == 0
				&& $indexstatstups->recordCount() == 0 && $indexstatsio->recordCount() == 0)) {
			$misc->printEmpty($lang['strnoinfo']);
		}
		else {
			// Referring foreign tables
			if ($referrers !== -99 && $referrers->recordCount() > 0) {
				echo "<h2 class=\"h6 fw-semibold mt-3\">{$lang['strreferringtables']}</h2>\n";

				$columns = array (
					'schema' => array (
						'title' => $lang['strschema'],
						'field' => field('nspname')
					),
					'table' => array (
						'title' => $lang['strtable'],
						'field' => field('relname'),
					),
					'name' => array (
						'title' => $lang['strname'],
						'field' => field('conname'),
					),
					'definition' => array (
						'title' => $lang['strdefinition'],
						'field' => field('consrc'),
					),
					'actions' => array (
						'title' => $lang['stractions'],
					)
				);

				$actions = array (
					'properties' => array (
						'content' => $lang['strproperties'],
						'attr'=> array (
							'href' => array (
								'url' => 'constraints.php',
								'urlvars' => array (
									'schema' => field('nspname'),
									'table' => field('relname')
								)
							)
						)
					)
				);

				$misc->printTable($referrers, $columns, $actions, 'info-referrers', $lang['strnodata']);
			}
			
			// Parent tables
			if ($parents->recordCount() > 0) {
				echo "<h2 class=\"h6 fw-semibold mt-3\">{$lang['strparenttables']}</h2>\n";

				$columns = array (
					'schema' => array (
						'title' => $lang['strschema'],
						'field' => field('nspname')
					),
					'table' => array (
						'title' => $lang['strtable'],
						'field' => field('relname'),
					),
						'actions' => array (
						'title' => $lang['stractions'],
					)
				);

				$actions = array (
					'properties' => array (
						'content' => $lang['strproperties'],
						'attr'=> array (
							'href' => array (
								'url' => 'tblproperties.php',
								'urlvars' => array (
									'schema' => field('nspname'),
									'table' => field('relname')
								)
							)
						)
					)
				);

				$misc->printTable($parents, $columns, $actions, 'info-parents', $lang['strnodata']);
			}
	
			// Child tables
			if ($children->recordCount() > 0) {
				echo "<h2 class=\"h6 fw-semibold mt-3\">{$lang['strchildtables']}</h2>\n";

				$columns = array (
					'schema' => array (
						'title' => $lang['strschema'],
						'field' => field('nspname')
					),
					'table' => array (
						'title' => $lang['strtable'],
						'field' => field('relname'),
					),
					'actions' => array (
						'title' => $lang['stractions'],
					)
				);
				
				$actions = array (
					'properties' => array (
						'content' => $lang['strproperties'],
						'attr'=> array (
							'href' => array (
								'url' => 'tblproperties.php',
								'urlvars' => array (
									'schema' => field('nspname'),
									'table' => field('relname')
								)
							)
						)
					)
				);
				
				$misc->printTable($children, $columns, $actions, 'info-children', $lang['strnodata']);

			}

			// Row activity
			if ($tablestatstups->recordCount() > 0) {
				$row = $tablestatstups->fields;
				echo "<h2 class=\"h6 fw-semibold mt-4\">{$lang['strrowperf']}</h2>\n";
				echo "<div class=\"ppa-stats\">\n";
				printStatGroup($lang['strsequential'], array(
					$lang['strscan'] => $row['seq_scan'], $lang['strread'] => $row['seq_tup_read']));
				printStatGroup($lang['strindex'], array(
					$lang['strscan'] => $row['idx_scan'], $lang['strfetch'] => $row['idx_tup_fetch']));
				printStatGroup($lang['strrows2'], array(
					$lang['strinsert'] => $row['n_tup_ins'], $lang['strupdate'] => $row['n_tup_upd'], $lang['strdelete'] => $row['n_tup_del']));
				echo "</div>\n";
			}

			// I/O: how much of what was read came from the cache
			if ($tablestatsio->recordCount() > 0) {
				$row = $tablestatsio->fields;
				echo "<h2 class=\"h6 fw-semibold mt-4\">{$lang['strioperf']}</h2>\n";
				echo "<div class=\"ppa-stat-table\">\n<table class=\"table table-sm align-middle mb-0\">\n";
				echo "<thead><tr><th></th><th class=\"text-end\">{$lang['strdisk']}</th><th class=\"text-end\">{$lang['strcache']}</th><th>{$lang['strhitrate']}</th></tr></thead>\n<tbody>\n";
				$areas = array('heap' => $lang['strheap'], 'idx' => $lang['strindex'], 'toast' => $lang['strtoast'], 'tidx' => $lang['strtoastindex']);
				foreach ($areas as $key => $title) {
					echo "<tr><th scope=\"row\" class=\"fw-normal\">{$title}</th>";
					echo "<td class=\"text-end\">", formatStat($row["{$key}_blks_read"]), "</td>";
					echo "<td class=\"text-end\">", formatStat($row["{$key}_blks_hit"]), "</td>";
					echo "<td>", hitRate($row["{$key}_blks_read"], $row["{$key}_blks_hit"]), "</td></tr>\n";
				}
				echo "</tbody>\n</table>\n</div>\n";
			}

			// Indexes: row activity and I/O of each in one table
			if ($indexstatstups->recordCount() > 0 || $indexstatsio->recordCount() > 0) {
				$indexes = array();
				foreach (array($indexstatstups, $indexstatsio) as $stats) {
					while (!$stats->EOF) {
						$name = $stats->fields['indexrelname'];
						$indexes[$name] = (isset($indexes[$name]) ? $indexes[$name] : array()) + $stats->fields;
						$stats->movenext();
					}
				}

				echo "<h2 class=\"h6 fw-semibold mt-4\">{$lang['strindexes']}</h2>\n";
				echo "<div class=\"ppa-stat-table ppa-stat-table-wide\">\n<table class=\"table table-sm align-middle mb-0\">\n<thead><tr><th>{$lang['strindex']}</th>";
				foreach (array('strscan', 'strread', 'strfetch', 'strdisk', 'strcache') as $key)
					echo "<th class=\"text-end\">{$lang[$key]}</th>";
				echo "<th>{$lang['strhitrate']}</th></tr></thead>\n<tbody>\n";
				foreach ($indexes as $name => $row) {
					echo "<tr><th scope=\"row\" class=\"fw-normal\">", $misc->copyable($misc->printVal($name), $name), "</th>";
					foreach (array('idx_scan', 'idx_tup_read', 'idx_tup_fetch', 'idx_blks_read', 'idx_blks_hit') as $key)
						echo "<td class=\"text-end\">", formatStat(isset($row[$key]) ? $row[$key] : null), "</td>";
					echo "<td>", hitRate(isset($row['idx_blks_read']) ? $row['idx_blks_read'] : null, isset($row['idx_blks_hit']) ? $row['idx_blks_hit'] : null), "</td></tr>\n";
				}
				echo "</tbody>\n</table>\n</div>\n";
			}
		}
	}

	/* A counter from pg_stat_*; a dash where the server has none. */
	function formatStat($value) {
		return ($value === null || $value === '') ? '<span class="text-secondary">&ndash;</span>' : number_format((float)$value);
	}

	function printStatGroup($title, $values) {
		echo "<section class=\"card ppa-stat\">\n<h3 class=\"card-header\">{$title}</h3>\n<dl class=\"card-body\">\n";
		foreach ($values as $label => $value)
			echo "<div><dt>{$label}</dt><dd>", formatStat($value), "</dd></div>\n";
		echo "</dl>\n</section>\n";
	}

	/* Share of block reads answered by the cache. Nothing read is not 0%. */
	function hitRate($read, $hit) {
		global $lang;

		$total = (float)$read + (float)$hit;
		if ($total == 0) return "<span class=\"small text-secondary\">{$lang['strnoreads']}</span>";

		$rate = round((float)$hit / $total * 100);
		return "<div class=\"ppa-rate\"><div class=\"progress\" role=\"progressbar\" aria-label=\"{$lang['strhitrate']}\" aria-valuenow=\"{$rate}\" aria-valuemin=\"0\" aria-valuemax=\"100\">"
			. "<div class=\"progress-bar\" style=\"width: {$rate}%\"></div></div><span>{$rate}%</span></div>";
	}

	$misc->printHeader($lang['strtables'] . ' - ' . $_REQUEST['table'] . ' - ' . $lang['strinfo']);
	$misc->printBody();
	
	switch ($action) {
		default:
			doDefault();
			break;
	}
	
	$misc->printFooter();

?>
