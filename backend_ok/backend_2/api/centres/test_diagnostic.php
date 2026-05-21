<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");

$result = [];

// ── 1. Version PHP ────────────────────────────────────────────────────────────
$result['php_version'] = phpversion();

// ── 2. Extensions disponibles ────────────────────────────────────────────────
$result['pdo_available']       = extension_loaded('pdo');
$result['pdo_mysql_available'] = extension_loaded('pdo_mysql');

// ── 3. Chemin réel du fichier ─────────────────────────────────────────────────
$result['current_dir']  = __DIR__;
$result['db_path']      = __DIR__ . '/../../config/database.php';
$result['db_exists']    = file_exists(__DIR__ . '/../../config/database.php');

// ── 4. Test de connexion DB ───────────────────────────────────────────────────
if ($result['db_exists']) {
    require_once __DIR__ . '/../../config/database.php';
    try {
        $pdo = getDBConnection();
        $result['db_connection'] = 'OK';

        // ── 5. Test des tables ────────────────────────────────────────────────
        $tables = ['centre', 'district', 'region', 'affectation_entreprise', 'user_entreprise'];
        foreach ($tables as $table) {
            try {
                $n = $pdo->query("SELECT COUNT(*) FROM $table")->fetchColumn();
                $result['tables'][$table] = "$n lignes";
            } catch (Exception $e) {
                $result['tables'][$table] = "ERREUR: " . $e->getMessage();
            }
        }
    } catch (Exception $e) {
        $result['db_connection'] = 'ERREUR: ' . $e->getMessage();
    }
} else {
    $result['db_connection'] = 'IMPOSSIBLE — database.php introuvable';
}

echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

