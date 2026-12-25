<?php

	/**
	 * Intro screen
	 *
	 * $Id: intro.php,v 1.19 2007/07/12 19:26:22 xzilla Exp $
	 */

	// Include application functions (no db conn)
	$_no_db_connection = true;
	include_once('./libraries/lib.inc.php');

	$misc->printHeader();
	$misc->printBody();

	$misc->printTrail('root');
	$misc->printTabs('root','intro');
?>

<div class="ppa-intro">
<div class="ppa-hero">
<h1><?php echo $appName ?> <span class="ppa-version"><?php echo $appVersion ?></span></h1>
<p class="ppa-welcome"><?php echo $lang['strintro'] ?></p>
<p><a class="ppa-primary" href="servers.php"><?php echo $lang['strservers'] ?></a></p>
<p class="ppa-runtime">PHP <?php echo phpversion() ?></p>
</div>

<form class="ppa-settings" method="get" action="intro.php">
<table class="table table-sm align-middle w-auto">
	<tr class="data1">
		<th class="data"><label for="ppa-language"><?php echo $lang['strlanguage'] ?></label></th>
		<td>
			<select class="form-select form-select-sm" id="ppa-language" name="language" onchange="this.form.submit()">
			<?php
			$language = isset($_SESSION['webdbLanguage']) ? $_SESSION['webdbLanguage'] : 'english';
			foreach ($appLangFiles as $k => $v) {
				echo "\t<option value=\"{$k}\"",
					($k == $language) ? ' selected="selected"' : '',
					">{$v}</option>\n";
			}
			?>
			</select>
		</td>
	</tr>
</table>
<noscript><p><input class="btn btn-sm btn-primary" type="submit" value="<?php echo $lang['stralter'] ?>" /></p></noscript>
</form>

<ul class="intro">
	<li><a href="http://phppgadmin.sourceforge.net/"><?php echo $lang['strppahome'] ?></a></li>
	<li><a href="<?php echo $lang['strpgsqlhome_url'] ?>"><?php echo $lang['strpgsqlhome'] ?></a></li>
	<li><a href="http://sourceforge.net/tracker/?group_id=37132&amp;atid=418980"><?php echo $lang['strreportbug'] ?></a></li>
	<li><a href="<?php echo $lang['strviewfaq_url'] ?>"><?php echo $lang['strviewfaq'] ?></a></li>
	<li><a target="_top" href="tests/selenium/selenium-lib/core/TestRunner.html?test=..%2F..%2FTestSuite.php&resultsUrl=..%2FpostResults">Selenium tests</a></li>
</ul>
</div>

<?php
	if (isset($_GET['language'])) $_reload_browser = true;
	$misc->printFooter();
?>
