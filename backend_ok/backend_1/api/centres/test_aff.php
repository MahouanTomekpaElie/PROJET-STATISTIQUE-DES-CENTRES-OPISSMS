<?php
// test_aff.php — à placer dans backend/api/centres/
header("Content-Type: application/json; charset=UTF-8");
require_once __DIR__ . '/../../config/database.php';
$pdo = getDBConnection();
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

// 1. Colonnes de affectation_entreprise
$cols_aff = $pdo->query("DESCRIBE affectation_entreprise")->fetchAll();

// 2. Colonnes de user_entreprise  
$cols_usr = $pdo->query("DESCRIBE user_entreprise")->fetchAll();

// 3. Quelques lignes brutes de affectation_entreprise
$rows = $pdo->query("SELECT * FROM affectation_entreprise WHERE statut=1 LIMIT 5")->fetchAll();

// 4. Test de la jointure exacte utilisée dans affiche_centres.php
$join = $pdo->query("
    SELECT ae.id, ae.id_centre, ae.id_user, ae.statut, u.id AS uid, u.nom_ese
    FROM affectation_entreprise ae
    INNER JOIN user_entreprise u ON u.id = ae.id_user
    WHERE ae.statut = 1
    LIMIT 5
")->fetchAll();

echo json_encode([
    'colonnes_affectation' => array_column($cols_aff, 'Field'),
    'colonnes_user'        => array_column($cols_usr,  'Field'),
    'lignes_brutes'        => $rows,
    'jointure_test'        => $join,
], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

