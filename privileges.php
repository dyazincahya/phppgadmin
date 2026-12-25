<?php

	/**
	 * Manage privileges in a database
	 *
	 * $Id: privileges.php,v 1.45 2007/09/13 13:41:01 ioguix Exp $
	 */

	// Include application functions
	include_once('./libraries/lib.inc.php');
	
	$action = (isset($_REQUEST['action'])) ? $_REQUEST['action'] : '';
	if (!isset($msg)) $msg = '';

	/**
	 * Grant permissions on an object to a user
	 * @param $confirm To show entry screen
	 * @param $mode 'grant' or 'revoke'
	 * @param $msg (optional) A message to show
	 */
	function doAlter($confirm, $mode, $msg = '') {
		global $data, $misc;
		global $lang;

		if (!isset($_REQUEST['username'])) $_REQUEST['username'] = array();
		if (!isset($_REQUEST['groupname'])) $_REQUEST['groupname'] = array();
		if (!isset($_REQUEST['privilege'])) $_REQUEST['privilege'] = array();
	
		if ($confirm) {
			// Get users from the database
			$users = $data->getUsers();
			// Get groups from the database
			$groups = $data->getGroups();
		
			$misc->printTrail($_REQUEST['subject']);
			
			switch ($mode) {
				case 'grant':
					$misc->printTitle($lang['strgrant'],'pg.privilege.grant');
					break;
				case 'revoke':
					$misc->printTitle($lang['strrevoke'],'pg.privilege.revoke');
					break;
			}
			$misc->printMsg($msg);
			
			echo "<form action=\"privileges.php\" method=\"post\" class=\"ppa-grant\">\n";

			// who it applies to
			echo "<fieldset>\n<legend>{$lang['strgrantees']}</legend>\n";
			echo "<div class=\"form-check form-switch\"><input class=\"form-check-input\" type=\"checkbox\" role=\"switch\" id=\"public\" name=\"public\"",
				(isset($_REQUEST['public']) ? ' checked="checked"' : ''), " /><label class=\"form-check-label\" for=\"public\">PUBLIC <span class=\"text-secondary\">{$lang['strpublichint']}</span></label></div>\n";
			echo "<div class=\"ppa-grantees\">\n";
			echo "<label>{$lang['strusers']}<select class=\"form-select form-select-sm\" name=\"username[]\" multiple=\"multiple\" size=\"8\">\n";
			while (!$users->EOF) {
				$uname = htmlspecialchars((string)$users->fields['usename']);
				echo "<option value=\"{$uname}\"",
					in_array($users->fields['usename'], $_REQUEST['username']) ? ' selected="selected"' : '', ">{$uname}</option>\n";
				$users->moveNext();
			}
			echo "</select></label>\n";
			// Only show groups if there are groups!
			if ($groups->recordCount() > 0) {
				echo "<label>{$lang['strgroups']}<select class=\"form-select form-select-sm\" name=\"groupname[]\" multiple=\"multiple\" size=\"8\">\n";
				while (!$groups->EOF) {
					$gname = htmlspecialchars((string)$groups->fields['groname']);
					echo "<option value=\"{$gname}\"",
						in_array($groups->fields['groname'], $_REQUEST['groupname']) ? ' selected="selected"' : '', ">{$gname}</option>\n";
					$groups->moveNext();
				}
				echo "</select></label>\n";
			}
			echo "</div>\n</fieldset>\n";

			echo "<fieldset>\n<legend>{$lang['strprivileges']} <span class=\"text-danger\" aria-hidden=\"true\">*</span></legend>\n<div class=\"ppa-privs\">\n";
			foreach ($data->privlist[$_REQUEST['subject']] as $v) {
				$v = htmlspecialchars($v);
				printGrantCheck("privilege[$v]", $v, isset($_REQUEST['privilege'][$v]));
			}
			echo "</div>\n</fieldset>\n";

			// Grant option
			if ($data->hasGrantOption()) {
				echo "<fieldset>\n<legend>{$lang['stroptions']}</legend>\n<div class=\"ppa-privs\">\n";
				printGrantCheck('grantoption', ($mode == 'revoke') ? 'GRANT OPTION FOR' : 'GRANT OPTION', isset($_REQUEST['grantoption']));
				if ($mode == 'revoke') printGrantCheck('cascade', 'CASCADE', isset($_REQUEST['cascade']));
				echo "</div>\n</fieldset>\n";
			}

			echo "<p><input type=\"hidden\" name=\"action\" value=\"save\" />\n";
			echo "<input type=\"hidden\" name=\"mode\" value=\"", htmlspecialchars($mode), "\" />\n";
			echo "<input type=\"hidden\" name=\"subject\" value=\"", htmlspecialchars((string)$_REQUEST['subject']), "\" />\n";
			if (isset($_REQUEST[$_REQUEST['subject'].'_oid']))
				echo "<input type=\"hidden\" name=\"", htmlspecialchars($_REQUEST['subject'].'_oid'),
					"\" value=\"", htmlspecialchars((string)$_REQUEST[$_REQUEST['subject'].'_oid']), "\" />\n";
			echo "<input type=\"hidden\" name=\"", htmlspecialchars((string)$_REQUEST['subject']),
				"\" value=\"", htmlspecialchars((string)$_REQUEST[$_REQUEST['subject']]), "\" />\n";
			if ($_REQUEST['subject'] == 'column')
				echo "<input type=\"hidden\" name=\"table\" value=\"",
					htmlspecialchars((string)$_REQUEST['table']), "\" />\n";
			echo $misc->form;
			if ($mode == 'grant')
				echo "<input class=\"btn btn-sm btn-primary\" type=\"submit\" name=\"grant\" value=\"{$lang['strgrant']}\" />\n";
			elseif ($mode == 'revoke')
				echo "<input class=\"btn btn-sm btn-primary\" type=\"submit\" name=\"revoke\" value=\"{$lang['strrevoke']}\" />\n";
			echo "<input class=\"btn btn-sm btn-outline-secondary\" type=\"submit\" name=\"cancel\" value=\"{$lang['strcancel']}\" /></p>";
			echo "</form>\n";
		}
		else {
			// Determine whether object should be ref'd by name or oid.
			if (isset($_REQUEST[$_REQUEST['subject'].'_oid']))
				$object = $_REQUEST[$_REQUEST['subject'].'_oid'];
			else
				$object = $_REQUEST[$_REQUEST['subject']];

			if (isset($_REQUEST['table'])) $table = $_REQUEST['table'];
			else $table = null;
			$status = $data->setPrivileges(($mode == 'grant') ? 'GRANT' : 'REVOKE', $_REQUEST['subject'], $object,
				isset($_REQUEST['public']), $_REQUEST['username'], $_REQUEST['groupname'], array_keys($_REQUEST['privilege']),
				isset($_REQUEST['grantoption']), isset($_REQUEST['cascade']), $table);

			if ($status == 0)
				doDefault($lang['strgranted']);
			elseif ($status == -3 || $status == -4)
				doAlter(true, $_REQUEST['mode'], $lang['strgrantbad']);
			else
				doAlter(true, $_REQUEST['mode'], $lang['strgrantfailed']);
		}
	}

	function printGrantCheck($name, $label, $checked) {
		echo "<div class=\"form-check\"><input class=\"form-check-input\" type=\"checkbox\" id=\"{$name}\" name=\"{$name}\"",
			($checked ? ' checked="checked"' : ''), " /><label class=\"form-check-label\" for=\"{$name}\">{$label}</label></div>\n";
	}

	/**
	 * Show permissions on a database, namespace, relation, language or function
	 */
	function doDefault($msg = '') {
		global $data, $misc, $database;
		global $lang;

		$misc->printTrail($_REQUEST['subject']);
		
		# @@@FIXME: This switch is just a temporary solution,
		# need a better way, maybe every type of object should
		# have a tab bar???
		switch ($_REQUEST['subject']) {
			case 'server':
			case 'database':
			case 'schema':
			case 'table':
			case 'column':
			case 'view':
				$misc->printTabs($_REQUEST['subject'], 'privileges');
				break;
			default:
				$misc->printTitle($lang['strprivileges'], 'pg.privilege');
		}
		$misc->printMsg($msg);

		// Determine whether object should be ref'd by name or oid.
		if (isset($_REQUEST[$_REQUEST['subject'].'_oid']))
			$object = $_REQUEST[$_REQUEST['subject'].'_oid'];
		else
			$object = $_REQUEST[$_REQUEST['subject']];
		
		// Get the privileges on the object, given its type
		if ($_REQUEST['subject'] == 'column')
			$privileges = $data->getPrivileges($object, 'column', $_REQUEST['table']);
		else
			$privileges = $data->getPrivileges($object, $_REQUEST['subject']);

		if (!is_array($privileges)) {
			// the access list holds something this version does not know
			echo "<p class=\"alert alert-danger\" role=\"alert\">{$lang['strprivilegesunreadable']}</p>\n";
		}
		elseif (sizeof($privileges) > 0) {
			// ALL PRIVILEGES is shorthand for granting, not a privilege of its own
			$names = array_diff($data->privlist[$_REQUEST['subject']], array('ALL PRIVILEGES'));

			echo "<div class=\"ppa-matrix\">\n<table class=\"table table-sm table-hover align-middle mb-0\">\n<thead><tr>";
			if (!$data->hasRoles()) echo "<th>{$lang['strtype']}</th><th>{$lang['struser']}/{$lang['strgroup']}</th>";
			else echo "<th>{$lang['strrole']}</th>";
			foreach ($names as $name) echo "<th class=\"text-center\">{$name}</th>";
			if ($data->hasGrantOption()) echo "<th>{$lang['strgrantor']}</th>";
			echo "</tr></thead>\n<tbody>\n";

			foreach ($privileges as $v) {
				echo "<tr>";
				if (!$data->hasRoles()) echo "<td>", $misc->printVal($v[0]), "</td>";
				// an entry without a name is what every role gets
				if ($v[0] == 'public' || $v[1] == '')
					echo "<th scope=\"row\"><span class=\"badge text-bg-secondary\">PUBLIC</span> <span class=\"small fw-normal text-secondary\">{$lang['strpublichint']}</span></th>";
				else
					echo "<th scope=\"row\" class=\"fw-semibold\">", $misc->printVal($v[1]), "</th>";
				foreach ($names as $name) {
					$has = in_array($name, $v[2]);
					echo "<td class=\"text-center\"><span class=\"", ($has ? 'ppa-yes' : 'ppa-no'), "\" aria-hidden=\"true\"></span>",
						"<span class=\"visually-hidden\">", ($has ? $lang['stryes'] : $lang['strno']), "</span>";
					// may pass this privilege on
					if ($data->hasGrantOption() && in_array($name, $v[4]))
						echo "<sup class=\"ppa-grantable\" title=\"GRANT OPTION\">{$lang['strasterisk']}</sup>";
					echo "</td>";
				}
				if ($data->hasGrantOption()) echo "<td class=\"text-secondary\">", $misc->printVal($v[3]), "</td>";
				echo "</tr>\n";
			}

			echo "</tbody>\n</table>\n</div>\n";
			if ($data->hasGrantOption() && array_filter(array_column($privileges, 4)))
				echo "<p class=\"form-text\">{$lang['strasterisk']} {$lang['strcangrant']}</p>\n";
		}
		else {
			$misc->printEmpty($lang['strnoprivileges']);
		}
		
		// Links for granting to a user or group
		switch ($_REQUEST['subject']) {
			case 'table':
			case 'view':
			case 'sequence':
			case 'function':
			case 'tablespace':
				$alllabel = "showall{$_REQUEST['subject']}s";
				$allurl = "{$_REQUEST['subject']}s.php";
				$alltxt = $lang["strshowall{$_REQUEST['subject']}s"];
				break;
			case 'schema':
				$alllabel = "showallschemas";
				$allurl = "schemas.php";
				$alltxt = $lang["strshowallschemas"];
				break;
			case 'database':
				$alllabel = "showalldatabases";
				$allurl = 'all_db.php';
				$alltxt = $lang['strshowalldatabases'];
				break;
		}

		$subject = $_REQUEST['subject'];
		$object = $_REQUEST[$_REQUEST['subject']];
		
		if ($_REQUEST['subject'] == 'function') {
			$objectoid = $_REQUEST[$_REQUEST['subject'].'_oid'];
			$urlvars = array (
				'action' => 'alter',
				'server' => $_REQUEST['server'],
				'database' => $_REQUEST['database'],
				'schema' => $_REQUEST['schema'],
				$subject => $object,
				"{$subject}_oid" => $objectoid,
				'subject'=> $subject
			);
		}
		else if ($_REQUEST['subject'] == 'column') {
			$urlvars = array (
				'action' => 'alter',
				'server' => $_REQUEST['server'],
				'database' => $_REQUEST['database'],
				'schema' => $_REQUEST['schema'],
				$subject => $object,
				'subject'=> $subject
			);

			if (isset($_REQUEST['table']))
				$urlvars['table'] = $_REQUEST['table'];
			else
				$urlvars['view'] = $_REQUEST['view'];
		}
		else {
			$urlvars = array (
				'action' => 'alter',
				'server' => $_REQUEST['server'],
				'database' => $_REQUEST['database'],
				$subject => $object,
				'subject'=> $subject
			);
			if (isset($_REQUEST['schema'])) {
				$urlvars['schema'] = $_REQUEST['schema'];
			}
		}

		$navlinks = array (
			'grant' => array (
				'attr'=> array (
					'href' => array (
						'url' => 'privileges.php',
						'urlvars' => array_merge($urlvars, array('mode' => 'grant'))
					)
				),
				'content' => $lang['strgrant']
			),
			'revoke' => array (
				'attr'=> array (
					'href' => array (
						'url' => 'privileges.php',
						'urlvars' => array_merge($urlvars, array('mode' => 'revoke'))
					)
				),
				'content' => $lang['strrevoke']
			)
		);

		if (isset($allurl)) {
			$navlinks[$alllabel] = array (
				'attr'=> array (
					'href' => array (
						'url' => $allurl,
						'urlvars' => array (
							'server' => $_REQUEST['server'],
							'database' => $_REQUEST['database']
						)
					)
				),
				'content' => $alltxt
			);
			if (isset($_REQUEST['schema'])) {
				$navlinks[$alllabel]['attr']['href']['urlvars']['schema'] = $_REQUEST['schema'];
			}
		}

		$misc->printNavLinks($navlinks, 'privileges-privileges', get_defined_vars());
	}

	$misc->printHeader($lang['strprivileges']);
	$misc->printBody();

	switch ($action) {
		case 'save':
			if (isset($_REQUEST['cancel'])) doDefault();
			else doAlter(false, $_REQUEST['mode']);
			break;
		case 'alter':
			doAlter(true, $_REQUEST['mode']);
			break;
		default:
			doDefault();
			break;
	}	

	$misc->printFooter();
	
?>
