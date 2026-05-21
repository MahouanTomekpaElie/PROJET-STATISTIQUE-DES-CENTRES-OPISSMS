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
$action      = strParam('action');       // districts | regions | stats_totaux | stat_annuelle
$annee       = intParam('annee',   (int) date('Y'));
$mois        = intParam('mois',    (int) date('n'));   // 1-12
$district_id = intParam('district_id');
$region_id   = intParam('region_id');
$date_debut  = strParam('date_debut');  // YYYY-MM-DD optionnel
$date_fin    = strParam('date_fin');    // YYYY-MM-DD optionnel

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
// ACTION : tableau statistique annuel par district
// ══════════════════════════════════════════════════════════════════════════════
if ($action === 'stat_annuelle') {
    $anneeVal = $annee; // entier déjà capturé

    // Paramètres plage de dates précise (optionnels)
    $dateDebut = strParam('date_debut'); // format YYYY-MM-DD
    $dateFin   = strParam('date_fin');   // format YYYY-MM-DD

    // Si pas de plage précise → toute l'année
    if (!$dateDebut) $dateDebut = "{$anneeVal}-01-01";
    if (!$dateFin)   $dateFin   = "{$anneeVal}-12-31";

    // ── 1. Tous les districts qui ont au moins 1 centre ──────────────────────
    $stmtDist = $pdo->query(
        "SELECT d.IDDIST, d.NOMDIST
           FROM district d
          WHERE EXISTS (SELECT 1 FROM centre c WHERE c.IDDIST = d.IDDIST)
          ORDER BY d.NOMDIST ASC"
    );
    $districts = $stmtDist->fetchAll(PDO::FETCH_ASSOC);

    $rows = [];

    foreach ($districts as $dist) {
        $did = (int) $dist['IDDIST'];

        // ── Total centres du district ────────────────────────────────────────
        $s = $pdo->prepare("SELECT COUNT(*) FROM centre WHERE IDDIST = :did");
        $s->execute([':did' => $did]);
        $totalCentres = (int) $s->fetchColumn();

        // ── Centres ACTIFS (au moins 1 RDV dans calendrier sur la plage) ────
        $s = $pdo->prepare(
            "SELECT COUNT(DISTINCT c.IDCENTR)
               FROM centre c
              WHERE c.IDDIST = :did
                AND EXISTS (
                    SELECT 1 FROM calendrier cal
                     WHERE cal.IDCENTR = c.IDCENTR
                       AND cal.DATERAPEL BETWEEN :dd AND :df
                )"
        );
        $s->execute([':did' => $did, ':dd' => $dateDebut, ':df' => $dateFin]);
        $centresActifs = (int) $s->fetchColumn();

        $centresNonActifs = $totalCentres - $centresActifs;

        // ── Abonnés actifs (patient.statut=1 + au moins 1 cal dans la plage) ─
        $s = $pdo->prepare(
            "SELECT COUNT(DISTINCT ip.IDPAT)
               FROM info_patient ip
               JOIN patient p ON p.IDPAT = ip.IDPAT
              WHERE ip.IDDIST = :did
                AND p.statut  = 1
                AND EXISTS (
                    SELECT 1 FROM calendrier cal
                     WHERE cal.IDPAT    = ip.IDPAT
                       AND cal.IDDIST   = :did
                       AND cal.DATERAPEL BETWEEN :dd AND :df
                )"
        );
        $s->execute([':did' => $did, ':dd' => $dateDebut, ':df' => $dateFin]);
        $totalAbonneActif = (int) $s->fetchColumn();

        // ── Abonnés par sexe ─────────────────────────────────────────────────
        $s = $pdo->prepare(
            "SELECT ip.SEXEPAT, COUNT(DISTINCT ip.IDPAT) AS nb
               FROM info_patient ip
               JOIN patient p ON p.IDPAT = ip.IDPAT
              WHERE ip.IDDIST = :did
                AND p.statut  = 1
                AND EXISTS (
                    SELECT 1 FROM calendrier cal
                     WHERE cal.IDPAT   = ip.IDPAT
                       AND cal.IDDIST  = :did
                       AND cal.DATERAPEL BETWEEN :dd AND :df
                )
              GROUP BY ip.SEXEPAT"
        );
        $s->execute([':did' => $did, ':dd' => $dateDebut, ':df' => $dateFin]);
        $sexeRows = $s->fetchAll(PDO::FETCH_ASSOC);
        $nbM = 0; $nbF = 0;
        foreach ($sexeRows as $sr) {
            $sx = strtoupper(trim($sr['SEXEPAT'] ?? ''));
            if ($sx === 'M') $nbM = (int) $sr['nb'];
            if ($sx === 'F') $nbF = (int) $sr['nb'];
        }

        // ── Abonnés par tranche d'âge (DATEPAT) ─────────────────────────────
        // On calcule l'âge à la date de fin de la plage
        $s = $pdo->prepare(
            "SELECT
                SUM(CASE WHEN TIMESTAMPDIFF(MONTH, ip.DATEPAT, :refdate) BETWEEN 0  AND 11  THEN 1 ELSE 0 END) AS age_0_1,
                SUM(CASE WHEN TIMESTAMPDIFF(YEAR,  ip.DATEPAT, :refdate) BETWEEN 1  AND 2   THEN 1 ELSE 0 END) AS age_1_3,
                SUM(CASE WHEN TIMESTAMPDIFF(YEAR,  ip.DATEPAT, :refdate) BETWEEN 3  AND 4   THEN 1 ELSE 0 END) AS age_3_5,
                SUM(CASE WHEN TIMESTAMPDIFF(YEAR,  ip.DATEPAT, :refdate) BETWEEN 5  AND 8   THEN 1 ELSE 0 END) AS age_5_9,
                SUM(CASE WHEN TIMESTAMPDIFF(YEAR,  ip.DATEPAT, :refdate) >= 9               THEN 1 ELSE 0 END) AS age_9_plus
               FROM info_patient ip
               JOIN patient p ON p.IDPAT = ip.IDPAT
              WHERE ip.IDDIST = :did
                AND p.statut  = 1
                AND ip.DATEPAT NOT IN ('0000-00-00', '')
                AND ip.DATEPAT IS NOT NULL
                AND EXISTS (
                    SELECT 1 FROM calendrier cal
                     WHERE cal.IDPAT   = ip.IDPAT
                       AND cal.IDDIST  = :did
                       AND cal.DATERAPEL BETWEEN :dd AND :df
                )"
        );
        $s->execute([':did' => $did, ':refdate' => $dateFin, ':dd' => $dateDebut, ':df' => $dateFin]);
        $ages = $s->fetch(PDO::FETCH_ASSOC);

        // ── RDV Attendus (DATERAPEL dans la plage) ────────────────────────────
        $s = $pdo->prepare(
            "SELECT COUNT(*) FROM calendrier
              WHERE IDDIST    = :did
                AND DATERAPEL BETWEEN :dd AND :df"
        );
        $s->execute([':did' => $did, ':dd' => $dateDebut, ':df' => $dateFin]);
        $rdvAttendu = (int) $s->fetchColumn();

        // ── RDV Pris (PRESENCE valide dans la plage) ──────────────────────────
        $s = $pdo->prepare(
            "SELECT COUNT(*) FROM calendrier
              WHERE IDDIST   = :did
                AND PRESENCE NOT IN ('0000-00-00', '')
                AND PRESENCE IS NOT NULL
                AND PRESENCE BETWEEN :dd AND :df"
        );
        $s->execute([':did' => $did, ':dd' => $dateDebut, ':df' => $dateFin]);
        $rdvPris = (int) $s->fetchColumn();

        $rows[] = [
            'district_id'       => $did,
            'district'          => $dist['NOMDIST'],
            'total_centres'     => $totalCentres,
            'centres_actifs'    => $centresActifs,
            'centres_non_actifs'=> $centresNonActifs,
            'abonne_actif'      => $totalAbonneActif,
            'abonne_m'          => $nbM,
            'abonne_f'          => $nbF,
            'age_0_1'           => (int) ($ages['age_0_1']   ?? 0),
            'age_1_3'           => (int) ($ages['age_1_3']   ?? 0),
            'age_3_5'           => (int) ($ages['age_3_5']   ?? 0),
            'age_5_9'           => (int) ($ages['age_5_9']   ?? 0),
            'age_9_plus'        => (int) ($ages['age_9_plus']?? 0),
            'rdv_attendu'       => $rdvAttendu,
            'rdv_pris'          => $rdvPris,
        ];
    }

    ok([
        'annee'      => $anneeVal,
        'date_debut' => $dateDebut,
        'date_fin'   => $dateFin,
        'lignes'     => $rows,
    ]);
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

// ══════════════════════════════════════════════════════════════════════════════
// ACTION : tableau statistique annuel par district
// ══════════════════════════════════════════════════════════════════════════════
if ($action === 'stat_annuelle') {

    // Bornes temporelles : plage précise si fournie, sinon toute l'année
    $borneDebut = ($date_debut !== '') ? $date_debut : "{$annee}-01-01";
    $borneFin   = ($date_fin   !== '') ? $date_fin   : "{$annee}-12-31";

    // Date de référence pour le calcul d'âge = 01/01 de l'année
    $refAge = "{$annee}-01-01";

    // ── Tous les districts (sauf IDDIST=0) ───────────────────────────────────
    $stmtDist = $pdo->query(
        "SELECT IDDIST, NOMDIST FROM district ORDER BY NOMDIST ASC"
    );
    $allDistricts = $stmtDist->fetchAll(PDO::FETCH_ASSOC);

    // ── Filtre district/region si demandé ────────────────────────────────────
    $distFilter = '';
    $distParams = [];
    if ($district_id > 0) {
        $distFilter  = 'AND ip.IDDIST = :did';
        $distParams[':did'] = $district_id;
    } elseif ($region_id > 0) {
        $distFilter  = 'AND ip.IDREG = :rid';
        $distParams[':rid'] = $region_id;
    }

    // ── Requête principale : stats par district ───────────────────────────────
    $sql = "
        SELECT
            d.IDDIST,
            d.NOMDIST AS district,

            -- Total centres dans le district
            (SELECT COUNT(*) FROM centre c2 WHERE c2.IDDIST = d.IDDIST) AS total_centres,

            -- Centres actifs : au moins 1 patient inscrit (info_patient) dans la période
            (SELECT COUNT(DISTINCT ip2.IDCENTR)
               FROM info_patient ip2
              WHERE ip2.IDDIST = d.IDDIST
                AND ip2.DATESAISIE BETWEEN :debut1 AND :fin1
            ) AS centres_actifs,

            -- Total abonnés distincts dans la période
            (SELECT COUNT(DISTINCT ip3.IDPAT)
               FROM info_patient ip3
               JOIN patient p3 ON p3.IDPAT = ip3.IDPAT
              WHERE ip3.IDDIST = d.IDDIST
                AND p3.statut = 1
                AND ip3.DATESAISIE BETWEEN :debut2 AND :fin2
            ) AS total_abonnes_actifs,

            -- Abonnés sexe M
            (SELECT COUNT(DISTINCT ip4.IDPAT)
               FROM info_patient ip4
               JOIN patient p4 ON p4.IDPAT = ip4.IDPAT
              WHERE ip4.IDDIST = d.IDDIST
                AND ip4.SEXEPAT = 'M'
                AND p4.statut = 1
                AND ip4.DATESAISIE BETWEEN :debut3 AND :fin3
            ) AS abonnes_m,

            -- Abonnés sexe F
            (SELECT COUNT(DISTINCT ip5.IDPAT)
               FROM info_patient ip5
               JOIN patient p5 ON p5.IDPAT = ip5.IDPAT
              WHERE ip5.IDDIST = d.IDDIST
                AND ip5.SEXEPAT = 'F'
                AND p5.statut = 1
                AND ip5.DATESAISIE BETWEEN :debut4 AND :fin4
            ) AS abonnes_f,

            -- Âge 0-1 an (moins de 12 mois au 01/01 de l'année)
            (SELECT COUNT(DISTINCT ip6.IDPAT)
               FROM info_patient ip6
               JOIN patient p6 ON p6.IDPAT = ip6.IDPAT
              WHERE ip6.IDDIST = d.IDDIST
                AND p6.statut = 1
                AND ip6.DATESAISIE BETWEEN :debut5 AND :fin5
                AND ip6.DATEPAT <> '0000-00-00'
                AND ip6.DATEPAT IS NOT NULL
                AND TIMESTAMPDIFF(MONTH, ip6.DATEPAT, :refage1) BETWEEN 0 AND 11
            ) AS age_0_1,

            -- Âge 1-3 ans
            (SELECT COUNT(DISTINCT ip7.IDPAT)
               FROM info_patient ip7
               JOIN patient p7 ON p7.IDPAT = ip7.IDPAT
              WHERE ip7.IDDIST = d.IDDIST
                AND p7.statut = 1
                AND ip7.DATESAISIE BETWEEN :debut6 AND :fin6
                AND ip7.DATEPAT <> '0000-00-00'
                AND ip7.DATEPAT IS NOT NULL
                AND TIMESTAMPDIFF(MONTH, ip7.DATEPAT, :refage2) BETWEEN 12 AND 35
            ) AS age_1_3,

            -- Âge 3-5 ans
            (SELECT COUNT(DISTINCT ip8.IDPAT)
               FROM info_patient ip8
               JOIN patient p8 ON p8.IDPAT = ip8.IDPAT
              WHERE ip8.IDDIST = d.IDDIST
                AND p8.statut = 1
                AND ip8.DATESAISIE BETWEEN :debut7 AND :fin7
                AND ip8.DATEPAT <> '0000-00-00'
                AND ip8.DATEPAT IS NOT NULL
                AND TIMESTAMPDIFF(MONTH, ip8.DATEPAT, :refage3) BETWEEN 36 AND 59
            ) AS age_3_5,

            -- Âge 5-9 ans
            (SELECT COUNT(DISTINCT ip9.IDPAT)
               FROM info_patient ip9
               JOIN patient p9 ON p9.IDPAT = ip9.IDPAT
              WHERE ip9.IDDIST = d.IDDIST
                AND p9.statut = 1
                AND ip9.DATESAISIE BETWEEN :debut8 AND :fin8
                AND ip9.DATEPAT <> '0000-00-00'
                AND ip9.DATEPAT IS NOT NULL
                AND TIMESTAMPDIFF(MONTH, ip9.DATEPAT, :refage4) BETWEEN 60 AND 107
            ) AS age_5_9,

            -- Âge 9+ ans
            (SELECT COUNT(DISTINCT ip10.IDPAT)
               FROM info_patient ip10
               JOIN patient p10 ON p10.IDPAT = ip10.IDPAT
              WHERE ip10.IDDIST = d.IDDIST
                AND p10.statut = 1
                AND ip10.DATESAISIE BETWEEN :debut9 AND :fin9
                AND ip10.DATEPAT <> '0000-00-00'
                AND ip10.DATEPAT IS NOT NULL
                AND TIMESTAMPDIFF(MONTH, ip10.DATEPAT, :refage5) >= 108
            ) AS age_9_plus,

            -- RDV attendus (DATERAPEL dans la période)
            (SELECT COUNT(*)
               FROM calendrier cal1
              WHERE cal1.IDDIST = d.IDDIST
                AND cal1.DATERAPEL BETWEEN :debut10 AND :fin10
            ) AS rdv_attendus,

            -- RDV pris (PRESENCE non nulle dans la période)
            (SELECT COUNT(*)
               FROM calendrier cal2
              WHERE cal2.IDDIST = d.IDDIST
                AND cal2.PRESENCE IS NOT NULL
                AND cal2.PRESENCE <> '0000-00-00'
                AND cal2.PRESENCE BETWEEN :debut11 AND :fin11
            ) AS rdv_pris

        FROM district d
        WHERE d.IDDIST > 0
        {$distFilter}
        ORDER BY d.NOMDIST ASC
    ";

    $params = array_merge([
        ':debut1'  => $borneDebut, ':fin1'  => $borneFin,
        ':debut2'  => $borneDebut, ':fin2'  => $borneFin,
        ':debut3'  => $borneDebut, ':fin3'  => $borneFin,
        ':debut4'  => $borneDebut, ':fin4'  => $borneFin,
        ':debut5'  => $borneDebut, ':fin5'  => $borneFin,
        ':debut6'  => $borneDebut, ':fin6'  => $borneFin,
        ':debut7'  => $borneDebut, ':fin7'  => $borneFin,
        ':debut8'  => $borneDebut, ':fin8'  => $borneFin,
        ':debut9'  => $borneDebut, ':fin9'  => $borneFin,
        ':debut10' => $borneDebut, ':fin10' => $borneFin,
        ':debut11' => $borneDebut, ':fin11' => $borneFin,
        ':refage1' => $refAge,
        ':refage2' => $refAge,
        ':refage3' => $refAge,
        ':refage4' => $refAge,
        ':refage5' => $refAge,
    ], $distParams);

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Typer les valeurs en int
    $lignes = array_map(function($r) {
        return [
            'district'           => $r['district'],
            'district_id'             => (int)$r['IDDIST'],
            'total_centres'      => (int)$r['total_centres'],
            'centres_actifs'     => (int)$r['centres_actifs'],
            'centres_inactifs'   => max(0, (int)$r['total_centres'] - (int)$r['centres_actifs']),
            'abonnes_actifs'     => (int)$r['total_abonnes_actifs'],
            'abonnes_M'          => (int)$r['abonnes_M'],
            'abonnes_F'          => (int)$r['abonnes_F'],
            'age_0_1'            => (int)$r['age_0_1'],
            'age_1_3'            => (int)$r['age_1_3'],
            'age_3_5'            => (int)$r['age_3_5'],
            'age_5_9'            => (int)$r['age_5_9'],
            'age_9_plus'         => (int)$r['age_9_plus'],
            'rdv_attendus'       => (int)$r['rdv_attendus'],
            'rdv_pris'           => (int)$r['rdv_pris'],
        ];
    }, $rows);

    // Ligne TOTAL général
    $total = [
        'district'           => 'TOTAL GÉNÉRAL',
        'district_id'             => 0,
        'total_centres'      => array_sum(array_column($lignes, 'total_centres')),
        'centres_actifs'     => array_sum(array_column($lignes, 'centres_actifs')),
        'centres_inactifs'   => array_sum(array_column($lignes, 'centres_inactifs')),
        'abonnes_actifs'     => array_sum(array_column($lignes, 'abonnes_actifs')),
        'abonnes_M'          => array_sum(array_column($lignes, 'abonnes_M')),
        'abonnes_F'          => array_sum(array_column($lignes, 'abonnes_F')),
        'age_0_1'            => array_sum(array_column($lignes, 'age_0_1')),
        'age_1_3'            => array_sum(array_column($lignes, 'age_1_3')),
        'age_3_5'            => array_sum(array_column($lignes, 'age_3_5')),
        'age_5_9'            => array_sum(array_column($lignes, 'age_5_9')),
        'age_9_plus'         => array_sum(array_column($lignes, 'age_9_plus')),
        'rdv_attendus'       => array_sum(array_column($lignes, 'rdv_attendus')),
        'rdv_pris'           => array_sum(array_column($lignes, 'rdv_pris')),
    ];

    ok([
        'annee'       => $annee,
        'date_debut'  => $borneDebut,
        'date_fin'    => $borneFin,
        'lignes'      => $lignes,
        'total'       => $total,
    ]);
}