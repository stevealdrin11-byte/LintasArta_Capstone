<?php
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

$patrolConn = new mysqli('localhost', 'root', '', 'db_patroli_lintasarta');
$patrolConn->set_charset('utf8mb4');
?>
