<?php
/**
 * API Hiérarchie (utilitaire pour les selects en cascade)
 * ─────────────────────────────────────────────────────────
 * GET /api/hierarchie.php?type=regions
 * GET /api/hierarchie.php?type=districts&id_region=X
 * GET /api/hierarchie.php?type=villes&id_region=X
 * GET /api/hierarchie.php?type=communes&id_ville=X
 * GET /api/hierarchie.php?type=quartiers&id_commune=X
 * GET /api/hierarchie.php?type=centres&id_district=X
 * GET /api/hierarchie.php?type=arbre&id_region=X   (arbre complet)
 */

require_once __DIR__ . '/../middleware/auth.php';

$authUser = requireAuth();
$pdo      = getDBConnection();

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    sendError('Méthode non autorisée.', 405);
}

$type = $_GET['type'] ?? null;

switch ($type) {

    // ── Toutes les régions ─────────────────────────────────────────────────
    case 'regions':
        $stmt = $pdo->query("SELECT IDREG AS id, NOMREG AS label FROM region ORDER BY NOMREG");
        sendSuccess(['regions' => $stmt->fetchAll()]);
        break;

    // ── Districts d'une région ─────────────────────────────────────────────
    case 'districts':
        $idReg = isset($_GET['id_region']) ? (int)$_GET['id_region'] : null;
        if (!$idReg) sendError('id_region requis.', 400);

        $stmt = $pdo->prepare("SELECT IDDIST AS id, NOMDIST AS label FROM district WHERE IDREG = :id ORDER BY NOMDIST");
        $stmt->execute([':id' => $idReg]);
        sendSuccess(['districts' => $stmt->fetchAll()]);
        break;

    // ── Villes d'une région ────────────────────────────────────────────────
    case 'villes':
        $idReg = isset($_GET['id_region']) ? (int)$_GET['id_region'] : null;
        if (!$idReg) sendError('id_region requis.', 400);

        $stmt = $pdo->prepare("SELECT ID AS id, VILLE AS label FROM ville WHERE IDREG = :id ORDER BY VILLE");
        $stmt->execute([':id' => $idReg]);
        sendSuccess(['villes' => $stmt->fetchAll()]);
        break;

    // ── Communes d'une ville ───────────────────────────────────────────────
    case 'communes':
        $idVille = isset($_GET['id_ville']) ? (int)$_GET['id_ville'] : null;
        if (!$idVille) sendError('id_ville requis.', 400);

        $stmt = $pdo->prepare("SELECT ID AS id, COMMUNE AS label FROM commune WHERE IDVILLE = :id ORDER BY COMMUNE");
        $stmt->execute([':id' => $idVille]);
        sendSuccess(['communes' => $stmt->fetchAll()]);
        break;

    // ── Quartiers d'une commune ────────────────────────────────────────────
    case 'quartiers':
        $idCommune = isset($_GET['id_commune']) ? (int)$_GET['id_commune'] : null;
        if (!$idCommune) sendError('id_commune requis.', 400);

        $stmt = $pdo->prepare("SELECT ID AS id, QUARTIER AS label FROM quartier WHERE IDCOMMUNE = :id ORDER BY QUARTIER");
        $stmt->execute([':id' => $idCommune]);
        sendSuccess(['quartiers' => $stmt->fetchAll()]);
        break;

    // ── Centres d'un district ──────────────────────────────────────────────
    case 'centres':
        $idDist = isset($_GET['id_district']) ? (int)$_GET['id_district'] : null;
        if (!$idDist) sendError('id_district requis.', 400);

        $stmt = $pdo->prepare("
            SELECT IDCENTR AS id, NOMCENTR AS label, RESPONSABLE, CONTACT, NATURECENTRE_ID
            FROM centre WHERE IDDIST = :id ORDER BY NOMCENTR
        ");
        $stmt->execute([':id' => $idDist]);
        sendSuccess(['centres' => $stmt->fetchAll()]);
        break;

    // ── Arbre complet d'une région ─────────────────────────────────────────
    case 'arbre':
        $idReg = isset($_GET['id_region']) ? (int)$_GET['id_region'] : null;
        if (!$idReg) sendError('id_region requis.', 400);

        $stmtR = $pdo->prepare("SELECT IDREG AS id, NOMREG AS nom FROM region WHERE IDREG = :id");
        $stmtR->execute([':id' => $idReg]);
        $region = $stmtR->fetch();
        if (!$region) sendError('Région introuvable.', 404);

        $stmtD = $pdo->prepare("SELECT IDDIST AS id, NOMDIST AS nom FROM district WHERE IDREG = :id ORDER BY NOMDIST");
        $stmtD->execute([':id' => $idReg]);
        $districts = $stmtD->fetchAll();

        $stmtC = $pdo->prepare("
            SELECT IDCENTR AS id, NOMCENTR AS nom, IDDIST AS id_district
            FROM centre WHERE IDDIST = :id_dist ORDER BY NOMCENTR
        ");

        foreach ($districts as &$district) {
            $stmtC->execute([':id_dist' => $district['id']]);
            $district['centres'] = $stmtC->fetchAll();
        }
        unset($district);

        $region['districts'] = $districts;

        sendSuccess(['arbre' => $region]);
        break;

    // ── Tous les centres disponibles pour affectation ─────────────────────
    case 'centres_disponibles':
        $id_user = isset($_GET['id_user']) ? (int)$_GET['id_user'] : null;
        $search  = !empty($_GET['search']) ? '%' . $_GET['search'] . '%' : '%';

        // Centres non encore affectés à cet utilisateur
        $excludeSQL = $id_user
            ? "AND c.IDCENTR NOT IN (SELECT id_centre FROM affectation_entreprise WHERE id_user = :id_user AND statut = 1)"
            : "";

        $params = [':search' => $search];
        if ($id_user) $params[':id_user'] = $id_user;

        $stmt = $pdo->prepare("
            SELECT c.IDCENTR AS id, c.NOMCENTR AS label,
                   d.NOMDIST AS district, r.NOMREG AS region
            FROM centre c
            INNER JOIN district d ON d.IDDIST = c.IDDIST
            INNER JOIN region r   ON r.IDREG  = d.IDREG
            WHERE c.NOMCENTR LIKE :search $excludeSQL
            ORDER BY r.NOMREG, d.NOMDIST, c.NOMCENTR
            LIMIT 200
        ");
        $stmt->execute($params);

        sendSuccess(['centres' => $stmt->fetchAll()]);
        break;

    default:
        sendError("Type invalide. Valeurs acceptées : regions, districts, villes, communes, quartiers, centres, centres_disponibles, arbre.", 400);
}