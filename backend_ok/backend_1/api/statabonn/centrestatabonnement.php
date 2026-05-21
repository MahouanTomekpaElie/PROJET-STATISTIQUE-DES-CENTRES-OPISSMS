<?php
/**
 * centrestatabonnement.php
 * API stats abonnements/patients par centre, district, région, mois
 * Compatible PHP 7.4
 */

declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');

// Handler global : toute erreur PHP non catchee retourne du JSON propre
set_exception_handler(function (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => $e->getMessage(),
        'file'    => basename($e->getFile()),
        'line'    => $e->getLine(),
    ], JSON_UNESCAPED_UNICODE);
    exit;
});
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

// ── Utilitaires ───────────────────────────────────────────────────────────────
function ok(array $data): void
{
    echo json_encode(['success' => true, 'data' => $data], JSON_UNESCAPED_UNICODE);
    exit;
}
function err(string $msg, int $code = 400): void
{
    http_response_code($code);
    echo json_encode(['success' => false, 'message' => $msg], JSON_UNESCAPED_UNICODE);
    exit;
}
function intParam(string $key, int $default = 0): int
{
    return isset($_GET[$key]) ? (int) $_GET[$key] : $default;
}
function strParam(string $key, string $default = ''): string
{
    return isset($_GET[$key]) ? trim((string) $_GET[$key]) : $default;
}

// ── Connexion ─────────────────────────────────────────────────────────────────
// Chemin : backend/api/statabonn/ -> ../../config/ = backend/config/
$dbConfig = __DIR__ . '/../../config/database.php';
if (!file_exists($dbConfig)) {
    err('database.php introuvable : ' . $dbConfig, 500);
}
require_once $dbConfig;

try {
    $pdo = getDBConnection();
} catch (Throwable $e) {
    err('Connexion DB echouee : ' . $e->getMessage(), 500);
}

$method = $_SERVER['REQUEST_METHOD'];

// ── Paramètres de la requête ──────────────────────────────────────────────────
$action      = strParam('action');       // districts | regions | stats_totaux
$annee       = intParam('annee',   (int) date('Y'));
$mois        = intParam('mois',    (int) date('n'));   // 1-12
$district_id = intParam('district_id');
$region_id   = intParam('region_id');

// ══════════════════════════════════════════════════════════════════════════════
// ACTION : liste des districts
// ══════════════════════════════════════════════════════════════════════════════
if ($action === 'districts') {
    $stmt = $pdo->query(
        "SELECT IDDIST AS id, NOMDIST AS label
           FROM district
          ORDER BY NOMDIST ASC"
    );
    ok(['districts' => $stmt->fetchAll()]);
}

// ══════════════════════════════════════════════════════════════════════════════
// ACTION : liste des régions pour un district
// ══════════════════════════════════════════════════════════════════════════════
if ($action === 'regions') {
    if ($district_id <= 0) err('district_id requis.');

    // La table `region` n'a PAS de colonne IDDIST.
    // La liaison est : district.IDREG → region.IDREG
    // On cherche donc la région du district demandé, puis toutes les régions
    // qui partagent le même IDREG (= la région à laquelle appartient ce district).
    // En pratique : 1 district → 1 région, donc on retourne cette région.
    $stmt = $pdo->prepare(
        "SELECT r.IDREG AS id, r.NOMREG AS label
           FROM region r
          INNER JOIN district d ON d.IDREG = r.IDREG
          WHERE d.IDDIST = :did
          ORDER BY r.NOMREG ASC"
    );
    $stmt->execute([':did' => $district_id]);
    ok(['regions' => $stmt->fetchAll()]);
}

// ══════════════════════════════════════════════════════════════════════════════
// ACTION : stats totaux (nombre de centres, patients, districts couverts)
// ══════════════════════════════════════════════════════════════════════════════
if ($action === 'stats_totaux') {
    $stmt = $pdo->query("SELECT COUNT(*) AS total FROM centre");
    $totalCentres = (int) $stmt->fetchColumn();

    $stmt = $pdo->query("SELECT COUNT(*) AS total FROM patient");
    $totalPatients = (int) $stmt->fetchColumn();

    $stmt = $pdo->query(
        "SELECT COUNT(DISTINCT IDDIST) AS total FROM info_patient WHERE IDDIST > 0"
    );
    $districtsCouv = (int) $stmt->fetchColumn();

    ok([
        'total_centres'        => $totalCentres,
        'total_patients'       => $totalPatients,
        'districts_couverts'   => $districtsCouv,
    ]);
}

// ══════════════════════════════════════════════════════════════════════════════
// FONCTION PRINCIPALE : construire les stats pour une période (mois/année)
// Retourne : tableau patients + stats barres
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Construit les clauses WHERE et les bindings selon les filtres actifs.
 * Toujours filtré sur l'année+mois passés.
 *
 * @param int    $annee
 * @param int    $mois         0 = toute l'année
 * @param int    $district_id  0 = tous
 * @param int    $region_id    0 = tous
 * @param array  &$bindings    tableau de bindings PDO (passé par référence)
 * @return string              fragment SQL WHERE (sans le mot WHERE)
 */
function buildWhere(int $annee, int $mois, int $district_id, int $region_id, array &$bindings): string
{
    $clauses = [];

    // Filtre temporel sur t_abonnement
    if ($mois > 0) {
        $clauses[]             = 'YEAR(ab.DATE_ABONN)  = :annee AND MONTH(ab.DATE_ABONN) = :mois';
        $bindings[':annee']    = $annee;
        $bindings[':mois']     = $mois;
    } else {
        $clauses[]             = 'YEAR(ab.DATE_ABONN)  = :annee';
        $bindings[':annee']    = $annee;
    }

    // Filtre géographique
    if ($region_id > 0) {
        $clauses[]             = 'ip.IDREG = :region_id';
        $bindings[':region_id'] = $region_id;
    } elseif ($district_id > 0) {
        $clauses[]              = 'ip.IDDIST = :district_id';
        $bindings[':district_id'] = $district_id;
    }

    return implode(' AND ', $clauses);
}

/**
 * Exécute la requête principale et retourne les lignes patients avec
 * toutes les informations nécessaires au tableau + stats.
 */
function fetchPatients(
    PDO $pdo,
    int $annee,
    int $mois,
    int $district_id,
    int $region_id
): array {
    $bindings = [];
    $where    = buildWhere($annee, $mois, $district_id, $region_id, $bindings);

    $sql = "
        SELECT
            ip.IDPAT,
            ip.NOMPAT,
            ip.PRENOMPAT,
            ip.NUMEROPAT,
            ip.IDCENTR,
            ip.IDDIST,
            ip.IDREG,
            c.NOMCENTR   AS nom_centre,
            d.NOMDIST    AS nom_district,
            r.NOMREG     AS nom_region,

            -- Présence : 1 si au moins une ligne calendrier avec une date de présence non nulle
            CASE
                WHEN EXISTS (
                    SELECT 1 FROM calendrier cal
                    WHERE cal.IDPAT = ip.IDPAT
                      AND cal.IDCENTR = ip.IDCENTR
                      AND cal.PRESENCE IS NOT NULL
                      AND cal.PRESENCE <> '0000-00-00'
                ) THEN 1
                ELSE 0
            END AS presence,

            -- Vaccin programmé : 1 si au moins une ligne calendrier avec IDVAC renseigné
            CASE
                WHEN EXISTS (
                    SELECT 1 FROM calendrier cal
                    WHERE cal.IDPAT = ip.IDPAT
                      AND cal.IDVAC IS NOT NULL
                      AND cal.IDVAC > 0
                ) THEN 1
                ELSE 0
            END AS vaccin_programme,

            -- Vaccin pris : 1 si programmé ET présence non nulle sur la ligne vaccin
            CASE
                WHEN EXISTS (
                    SELECT 1 FROM calendrier cal
                    WHERE cal.IDPAT = ip.IDPAT
                      AND cal.IDVAC IS NOT NULL
                      AND cal.IDVAC > 0
                      AND cal.PRESENCE IS NOT NULL
                      AND cal.PRESENCE <> '0000-00-00'
                ) THEN 1
                ELSE 0
            END AS vaccin_pris,

            ab.DATE_ABONN

        FROM t_abonnement ab
        INNER JOIN info_patient ip  ON ip.IDPAT  = ab.IDPAT
        LEFT  JOIN centre      c    ON c.IDCENTR  = ip.IDCENTR
        LEFT  JOIN district    d    ON d.IDDIST   = ip.IDDIST
        LEFT  JOIN region      r    ON r.IDREG    = ip.IDREG

        WHERE {$where}
        ORDER BY d.NOMDIST ASC, c.NOMCENTR ASC, ip.NOMPAT ASC, ip.PRENOMPAT ASC
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($bindings);
    return $stmt->fetchAll();
}

/**
 * Calcule les statistiques en bandes à partir des lignes patients.
 */
function computeStats(array $rows): array
{
    $total      = count($rows);
    $p0         = 0;
    $p1         = 0;
    $vProg      = 0;
    $vPris      = 0;
    $vNonPris   = 0;

    foreach ($rows as $r) {
        if ((int) $r['presence']         === 0) $p0++;
        if ((int) $r['presence']         === 1) $p1++;
        if ((int) $r['vaccin_programme'] === 1) $vProg++;
        if ((int) $r['vaccin_pris']      === 1) $vPris++;
        if ((int) $r['vaccin_programme'] === 1 && (int) $r['vaccin_pris'] === 0) $vNonPris++;
    }

    $pct = function (int $v) use ($total): float {
        return $total > 0 ? round(($v / $total) * 100, 1) : 0.0;
    };

    return [
        'total'                => $total,
        'presence_0'           => $p0,
        'presence_0_pct'       => $pct($p0),
        'presence_1'           => $p1,
        'presence_1_pct'       => $pct($p1),
        'vaccin_programme'     => $vProg,
        'vaccin_programme_pct' => $pct($vProg),
        'vaccin_pris'          => $vPris,
        'vaccin_pris_pct'      => $pct($vPris),
        'vaccin_non_pris'      => $vNonPris,
        'vaccin_non_pris_pct'  => $pct($vNonPris),
    ];
}

/**
 * Retourne le mois/année précédent.
 */
function prevMonth(int $mois, int $annee): array
{
    if ($mois === 1) return ['mois' => 12, 'annee' => $annee - 1];
    return ['mois' => $mois - 1, 'annee' => $annee];
}

/**
 * Formate les lignes patients pour le tableau frontend.
 */
function formatRows(array $rows): array
{
    return array_map(static function (array $r): array {
        return [
            'id'               => (int) $r['IDPAT'],
            'nom'              => trim($r['NOMPAT']    . ' ' . $r['PRENOMPAT']),
            'numero'           => $r['NUMEROPAT'] ?? '',
            'centre'           => $r['nom_centre']   ?? '',
            'district'         => $r['nom_district'] ?? '',
            'region'           => $r['nom_region']   ?? '',
            'id_centre'        => (int) ($r['IDCENTR'] ?? 0),
            'id_district'      => (int) ($r['IDDIST']  ?? 0),
            'id_region'        => (int) ($r['IDREG']   ?? 0),
            'presence'         => (int) $r['presence'],
            'vaccin_programme' => (int) $r['vaccin_programme'],
            'vaccin_pris'      => (int) $r['vaccin_pris'],
            'date_abonnement'  => $r['DATE_ABONN'] ?? '',
        ];
    }, $rows);
}

// ══════════════════════════════════════════════════════════════════════════════
// DISPATCH PRINCIPAL — aucune action spéciale → retourne les 3 périodes
// ══════════════════════════════════════════════════════════════════════════════

// Mois courant
$moisCurr  = $mois;
$anneeCurr = $annee;

// Mois précédent
$prev      = prevMonth($moisCurr, $anneeCurr);
$moisPrev  = $prev['mois'];
$anneePrev = $prev['annee'];

// Mois surpassé (avant-dernier)
$pprev      = prevMonth($moisPrev, $anneePrev);
$moisPPrev  = $pprev['mois'];
$anneePPrev = $pprev['annee'];

// Récupération des données pour les 3 périodes
$rowsCurr  = fetchPatients($pdo, $anneeCurr, $moisCurr,  $district_id, $region_id);
$rowsPrev  = fetchPatients($pdo, $anneePrev, $moisPrev,  $district_id, $region_id);
$rowsPPrev = fetchPatients($pdo, $anneePPrev, $moisPPrev, $district_id, $region_id);

ok([
    'annee'          => $anneeCurr,
    'district_id'    => $district_id,
    'region_id'      => $region_id,

    'ce_mois' => [
        'mois'    => $moisCurr,
        'annee'   => $anneeCurr,
        'label'   => sprintf('%02d/%d', $moisCurr, $anneeCurr),
        'patients' => formatRows($rowsCurr),
        'stats'    => computeStats($rowsCurr),
    ],

    'mois_precedent' => [
        'mois'    => $moisPrev,
        'annee'   => $anneePrev,
        'label'   => sprintf('%02d/%d', $moisPrev, $anneePrev),
        'patients' => formatRows($rowsPrev),
        'stats'    => computeStats($rowsPrev),
    ],

    'mois_surpasse' => [
        'mois'    => $moisPPrev,
        'annee'   => $anneePPrev,
        'label'   => sprintf('%02d/%d', $moisPPrev, $anneePPrev),
        'patients' => formatRows($rowsPPrev),
        'stats'    => computeStats($rowsPPrev),
    ],
]);