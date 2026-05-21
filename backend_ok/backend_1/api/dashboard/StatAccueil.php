<?php
// ═══════════════════════════════════════════════════════════════════════════════
// backend/api/dashboard/StatAccueil.php
// Statistiques globales pour le tableau de bord principal — toutes tables
// ═══════════════════════════════════════════════════════════════════════════════
ini_set('display_errors', 1);
error_reporting(E_ALL);

header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, X-Requested-With");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }

set_error_handler(function (int $errno, string $errstr) {
    http_response_code(500);
    echo json_encode(['success'=>false,'message'=>"Erreur serveur [$errno]: $errstr",'data'=>null]); exit;
});
set_exception_handler(function (Throwable $e) {
    http_response_code(500);
    echo json_encode(['success'=>false,'message'=>$e->getMessage(),'data'=>null]); exit;
});

require_once __DIR__ . '/../../config/database.php';
$pdo = getDBConnection();

$action = $_GET['action'] ?? 'stats';

if($action !== 'stats'){
    sendResponse(null, "Action invalide", 400);
}

function sendResponse($data, string $message = '', int $code = 200): never {
    http_response_code($code);
    echo json_encode(['success' => $code < 400, 'message' => $message, 'data' => $data],
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    exit;
}

function safeCount(PDO $pdo, string $sql, array $params = []): int {
    try {
        $s = $pdo->prepare($sql);
        $s->execute($params);
        return (int)$s->fetchColumn();
    } catch (Throwable $e) { return 0; }
}

function safeQuery(PDO $pdo, string $sql, array $params = []): array {
    try {
        $s = $pdo->prepare($sql);
        $s->execute($params);
        return $s->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) { return []; }
}

// ── Helpers dates ─────────────────────────────────────────────────────────────
$today        = date('Y-m-d');
$thisMonth    = date('Y-m');
$lastMonth    = date('Y-m', strtotime('-1 month'));
$thisYear     = date('Y');
$last6Months  = [];
for ($i = 5; $i >= 0; $i--) {
    $last6Months[] = date('Y-m', strtotime("-$i months"));
}

// ════════════════════════════════════════════════════════════════════════════
// 1. RÉSUMÉ GLOBAL (KPIs principaux)
// ════════════════════════════════════════════════════════════════════════════
$total_centres     = safeCount($pdo, "SELECT COUNT(*) FROM centre");
$total_entreprises = safeCount($pdo, "SELECT COUNT(*) FROM user_entreprise");
$total_affectations= safeCount($pdo, "SELECT COUNT(*) FROM affectation_entreprise WHERE statut=1");
$total_districts   = safeCount($pdo, "SELECT COUNT(*) FROM district");
$total_regions     = safeCount($pdo, "SELECT COUNT(*) FROM region");
$total_villes      = safeCount($pdo, "SELECT COUNT(*) FROM ville");
$total_communes    = safeCount($pdo, "SELECT COUNT(*) FROM commune");
$total_quartiers   = safeCount($pdo, "SELECT COUNT(*) FROM quartier");

// Taux d'affectation
$centres_affectes  = safeCount($pdo, "SELECT COUNT(DISTINCT id_centre) FROM affectation_entreprise WHERE statut=1");
$taux_affectation  = $total_centres > 0 ? round($centres_affectes / $total_centres * 100, 1) : 0;
$centres_avec_gps  = safeCount($pdo, "SELECT COUNT(*) FROM centre WHERE LAT!='0' AND LAT!='' AND LON!='0' AND LON!=''");
$taux_gps          = $total_centres > 0 ? round($centres_avec_gps / $total_centres * 100, 1) : 0;

// ════════════════════════════════════════════════════════════════════════════
// 2. CENTRES — statistiques détaillées
// ════════════════════════════════════════════════════════════════════════════

// Par nature
$centres_par_nature = safeQuery($pdo, "
    SELECT NATURECENTRE_ID AS nature_id, COUNT(*) AS nb
    FROM centre GROUP BY NATURECENTRE_ID ORDER BY NATURECENTRE_ID
");
$nature_labels = [1=>'Public', 2=>'Semi-privé', 3=>'Privé', 4=>'École'];
foreach ($centres_par_nature as &$row) {
    $row['label'] = $nature_labels[(int)$row['nature_id']] ?? 'Inconnu';
    $row['nb']    = (int)$row['nb'];
}
unset($row);

// Par district (top 8)
$centres_par_district = safeQuery($pdo, "
    SELECT d.NOMDIST AS district, r.NOMREG AS region, COUNT(c.IDCENTR) AS nb
    FROM centre c
    LEFT JOIN district d ON d.IDDIST = c.IDDIST
    LEFT JOIN region   r ON r.IDREG  = d.IDREG
    GROUP BY c.IDDIST ORDER BY nb DESC LIMIT 8
");

// Par région
$centres_par_region = safeQuery($pdo, "
    SELECT r.NOMREG AS region, COUNT(c.IDCENTR) AS nb
    FROM centre c
    LEFT JOIN district d ON d.IDDIST = c.IDDIST
    LEFT JOIN region   r ON r.IDREG  = d.IDREG
    GROUP BY r.IDREG ORDER BY nb DESC
");

// SMS activé
$centres_sms = safeCount($pdo, "SELECT COUNT(*) FROM centre WHERE REABONNEMENT_SMS=1");

// ════════════════════════════════════════════════════════════════════════════
// 3. ENTREPRISES — statistiques détaillées
// ════════════════════════════════════════════════════════════════════════════

// Par rôle
$entreprises_par_role = safeQuery($pdo, "
    SELECT role, COUNT(*) AS nb FROM user_entreprise GROUP BY role ORDER BY nb DESC
");
foreach ($entreprises_par_role as &$row) { $row['nb'] = (int)$row['nb']; }
unset($row);

// Avec/sans affectation
$entreprises_affectees  = safeCount($pdo, "SELECT COUNT(DISTINCT id_user) FROM affectation_entreprise WHERE statut=1");
$entreprises_sans_aff   = $total_entreprises - $entreprises_affectees;

// Nouvelles ce mois
$ent_ce_mois = safeCount($pdo,
    "SELECT COUNT(*) FROM user_entreprise WHERE DATE_FORMAT(DATECREATION,'%Y-%m')=?",
    [$thisMonth]
);
$ent_mois_dernier = safeCount($pdo,
    "SELECT COUNT(*) FROM user_entreprise WHERE DATE_FORMAT(DATECREATION,'%Y-%m')=?",
    [$lastMonth]
);
$ent_evolution = $ent_mois_dernier > 0
    ? round(($ent_ce_mois - $ent_mois_dernier) / $ent_mois_dernier * 100, 1)
    : ($ent_ce_mois > 0 ? 100 : 0);

// ════════════════════════════════════════════════════════════════════════════
// 4. AFFECTATIONS — statistiques détaillées
// ════════════════════════════════════════════════════════════════════════════

$aff_actives   = safeCount($pdo, "SELECT COUNT(*) FROM affectation_entreprise WHERE statut=1");
$aff_inactives = safeCount($pdo, "SELECT COUNT(*) FROM affectation_entreprise WHERE statut=0");
$aff_total     = $aff_actives + $aff_inactives;

// Affectations ce mois
$aff_ce_mois = safeCount($pdo,
    "SELECT COUNT(*) FROM affectation_entreprise WHERE DATE_FORMAT(DATECREATION,'%Y-%m')=? AND statut=1",
    [$thisMonth]
);
$aff_mois_dernier = safeCount($pdo,
    "SELECT COUNT(*) FROM affectation_entreprise WHERE DATE_FORMAT(DATECREATION,'%Y-%m')=? AND statut=1",
    [$lastMonth]
);
$aff_evolution = $aff_mois_dernier > 0
    ? round(($aff_ce_mois - $aff_mois_dernier) / $aff_mois_dernier * 100, 1)
    : ($aff_ce_mois > 0 ? 100 : 0);

// Top centres les plus peuplés
$top_centres = safeQuery($pdo, "
    SELECT c.NOMCENTR AS nom, COUNT(ae.id) AS nb_entreprises
    FROM affectation_entreprise ae
    INNER JOIN centre c ON c.IDCENTR = ae.id_centre
    WHERE ae.statut = 1
    GROUP BY ae.id_centre ORDER BY nb_entreprises DESC LIMIT 6
");
foreach ($top_centres as &$row) { $row['nb_entreprises'] = (int)$row['nb_entreprises']; }
unset($row);

// ════════════════════════════════════════════════════════════════════════════
// 5. GÉOGRAPHIE — couverture
// ════════════════════════════════════════════════════════════════════════════

$districts_couverts  = safeCount($pdo, "SELECT COUNT(DISTINCT c.IDDIST) FROM centre c");
$regions_couvertes   = safeCount($pdo, "SELECT COUNT(DISTINCT d.IDREG) FROM centre c LEFT JOIN district d ON d.IDDIST=c.IDDIST");
$taux_dist_couverts  = $total_districts > 0 ? round($districts_couverts / $total_districts * 100, 1) : 0;
$taux_reg_couvertes  = $total_regions   > 0 ? round($regions_couvertes  / $total_regions  * 100, 1) : 0;

// Couverture par région (nb centres, nb districts couverts)
$couverture_regions = safeQuery($pdo, "
    SELECT
        r.NOMREG                        AS region,
        COUNT(DISTINCT c.IDCENTR)       AS nb_centres,
        COUNT(DISTINCT c.IDDIST)        AS nb_districts,
        COUNT(DISTINCT ae.id_user)      AS nb_entreprises
    FROM region r
    LEFT JOIN district d   ON d.IDREG    = r.IDREG
    LEFT JOIN centre   c   ON c.IDDIST   = d.IDDIST
    LEFT JOIN affectation_entreprise ae ON ae.id_centre=c.IDCENTR AND ae.statut=1
    GROUP BY r.IDREG ORDER BY nb_centres DESC
");
foreach ($couverture_regions as &$row) {
    $row['nb_centres']     = (int)$row['nb_centres'];
    $row['nb_districts']   = (int)$row['nb_districts'];
    $row['nb_entreprises'] = (int)$row['nb_entreprises'];
}
unset($row);

// ════════════════════════════════════════════════════════════════════════════
// 6. ÉVOLUTION MENSUELLE (6 derniers mois) — courbes dynamiques
// ════════════════════════════════════════════════════════════════════════════

$evolution_labels = [];
$evolution_entreprises  = [];
$evolution_affectations = [];
$evolution_centres      = [];

foreach ($last6Months as $mois) {
    $evolution_labels[] = $mois;

    // Entreprises créées ce mois
    $evolution_entreprises[] = safeCount($pdo,
        "SELECT COUNT(*) FROM user_entreprise WHERE DATE_FORMAT(DATECREATION,'%Y-%m')=?",
        [$mois]
    );

    // Affectations actives créées ce mois
    $evolution_affectations[] = safeCount($pdo,
        "SELECT COUNT(*) FROM affectation_entreprise WHERE DATE_FORMAT(DATECREATION,'%Y-%m')=? AND statut=1",
        [$mois]
    );

    // Centres créés (si vous avez une date de création sur centre, sinon 0)
    // Tentative — si la colonne n'existe pas retourne 0 via safeCount
    $evolution_centres[] = safeCount($pdo,
        "SELECT COUNT(*) FROM centre WHERE DATE_FORMAT(DATECREATION,'%Y-%m')=?",
        [$mois]
    );
}

// Totaux cumulés (pour sparklines "stock total")
$cumul_entreprises  = [];
$cumul_affectations = [];
$running_ent = 0; $running_aff = 0;
foreach ($evolution_entreprises  as $v) { $running_ent += $v; $cumul_entreprises[]  = $running_ent; }
foreach ($evolution_affectations as $v) { $running_aff += $v; $cumul_affectations[] = $running_aff; }

// ════════════════════════════════════════════════════════════════════════════
// 7. ACTIVITÉ RÉCENTE — dernières entrées toutes tables
// ════════════════════════════════════════════════════════════════════════════

$recents_entreprises = safeQuery($pdo, "
    SELECT nom_ese AS nom, login, role, DATECREATION AS date
    FROM user_entreprise ORDER BY DATECREATION DESC LIMIT 5
");

$recents_affectations = safeQuery($pdo, "
    SELECT u.nom_ese AS entreprise, c.NOMCENTR AS centre,
           ae.DATECREATION AS date, ae.statut
    FROM affectation_entreprise ae
    INNER JOIN user_entreprise u ON u.id = ae.id_user
    INNER JOIN centre c ON c.IDCENTR = ae.id_centre
    ORDER BY ae.DATECREATION DESC LIMIT 5
");

// ════════════════════════════════════════════════════════════════════════════
// 8. SYNTHÈSE FINALE
// ════════════════════════════════════════════════════════════════════════════

sendResponse([

    // ── KPIs globaux ──────────────────────────────────────────────────────
    'kpis' => [
        'total_centres'          => $total_centres,
        'total_entreprises'      => $total_entreprises,
        'total_affectations'     => $total_affectations,
        'centres_affectes'       => $centres_affectes,
        'taux_affectation'       => $taux_affectation,
        'centres_avec_gps'       => $centres_avec_gps,
        'taux_gps'               => $taux_gps,
        'entreprises_affectees'  => $entreprises_affectees,
        'entreprises_sans_aff'   => $entreprises_sans_aff,
        'aff_actives'            => $aff_actives,
        'aff_inactives'          => $aff_inactives,
        'centres_sms'            => $centres_sms,
    ],

    // ── Géographie ────────────────────────────────────────────────────────
    'geo' => [
        'total_regions'          => $total_regions,
        'total_districts'        => $total_districts,
        'total_villes'           => $total_villes,
        'total_communes'         => $total_communes,
        'total_quartiers'        => $total_quartiers,
        'regions_couvertes'      => $regions_couvertes,
        'districts_couverts'     => $districts_couverts,
        'taux_regions'           => $taux_reg_couvertes,
        'taux_districts'         => $taux_dist_couverts,
        'couverture_regions'     => $couverture_regions,
    ],

    // ── Centres ───────────────────────────────────────────────────────────
    'centres' => [
        'par_nature'             => $centres_par_nature,
        'par_district'           => $centres_par_district,
        'par_region'             => $centres_par_region,
        'sms_actif'              => $centres_sms,
    ],

    // ── Entreprises ───────────────────────────────────────────────────────
    'entreprises' => [
        'par_role'               => $entreprises_par_role,
        'ce_mois'                => $ent_ce_mois,
        'mois_dernier'           => $ent_mois_dernier,
        'evolution_pct'          => $ent_evolution,
    ],

    // ── Affectations ──────────────────────────────────────────────────────
    'affectations' => [
        'ce_mois'                => $aff_ce_mois,
        'mois_dernier'           => $aff_mois_dernier,
        'evolution_pct'          => $aff_evolution,
        'top_centres'            => $top_centres,
    ],

    // ── Évolution mensuelle ───────────────────────────────────────────────
    'evolution' => [
        'labels'                 => $evolution_labels,
        'entreprises'            => $evolution_entreprises,
        'affectations'           => $evolution_affectations,
        'centres'                => $evolution_centres,
        'cumul_entreprises'      => $cumul_entreprises,
        'cumul_affectations'     => $cumul_affectations,
    ],

    // ── Activité récente ─────────────────────────────────────────────────
    'recents' => [
        'entreprises'            => $recents_entreprises,
        'affectations'           => $recents_affectations,
    ],

    // ── Meta ──────────────────────────────────────────────────────────────
    'meta' => [
        'generated_at'           => date('Y-m-d H:i:s'),
        'mois_courant'           => $thisMonth,
    ],

], "Statistiques récupérées avec succès.", 200);