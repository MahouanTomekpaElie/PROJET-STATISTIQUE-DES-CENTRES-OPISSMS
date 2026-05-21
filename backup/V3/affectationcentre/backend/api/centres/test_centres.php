<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");

// Tester uniquement l'action stats sans tout le fichier
$dbPath = __DIR__ . '/../../config/database.php';
require_once $dbPath;

try {
    $pdo = getDBConnection();
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

    $total = (int)$pdo->query("SELECT COUNT(*) FROM centre")->fetchColumn();
    $affectes = (int)$pdo->query("SELECT COUNT(DISTINCT id_centre) FROM affectation_entreprise WHERE statut=1")->fetchColumn();

    echo json_encode([
        'success' => true,
        'total_centres' => $total,
        'affectes' => $affectes,
    ]);
} catch (Exception $e) {
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}