<?php
/**
 * centrestatabonn.php — API stats OPISMS
 * Compatible PHP 7.4+
 */
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');

set_exception_handler(function (Throwable $e) {
    http_response_code(500);
    echo json_encode(['success'=>false,'message'=>$e->getMessage(),'file'=>basename($e->getFile()),'line'=>$e->getLine()], JSON_UNESCAPED_UNICODE);
    exit;
});
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

function ok(array $data): void {
    echo json_encode(['success'=>true,'data'=>$data], JSON_UNESCAPED_UNICODE);
    exit;
}
function err(string $msg, int $code = 400): void {
    http_response_code($code);
    echo json_encode(['success'=>false,'message'=>$msg], JSON_UNESCAPED_UNICODE);
    exit;
}
function intParam(string $k, int $d = 0): int { return isset($_GET[$k]) ? (int)$_GET[$k] : $d; }
function strParam(string $k, string $d = ''): string { return isset($_GET[$k]) ? trim((string)$_GET[$k]) : $d; }

// ── Recherche automatique de database.php ────────────────────────────────
$dbConfig = null;
$candidates = [
    __DIR__ . '/../../config/database.php',
    __DIR__ . '/../config/database.php',
    __DIR__ . '/../../../config/database.php',
    ($_SERVER['DOCUMENT_ROOT'] ?? '') . '/stat/backend/config/database.php',
    ($_SERVER['DOCUMENT_ROOT'] ?? '') . '/backend/config/database.php',
];
foreach ($candidates as $path) {
    if (file_exists($path)) { $dbConfig = $path; break; }
}
if (!$dbConfig) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'database.php introuvable',
        'dir'     => __DIR__,
        'docroot' => $_SERVER['DOCUMENT_ROOT'] ?? 'N/A',
        'testes'  => $candidates,
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}
require_once $dbConfig;
try { $pdo = getDBConnection(); } catch (Throwable $e) { err('DB: '.$e->getMessage(), 500); }

$action      = strParam('action');
$annee       = intParam('annee', (int)date('Y'));
$mois        = intParam('mois',  (int)date('n'));
$district_id = intParam('district_id');
$region_id   = intParam('region_id');
$date_debut  = strParam('date_debut');
$date_fin    = strParam('date_fin');

// ══════════════════════════════════════════════════════════════════════════════
// ACTION : all_regions — toutes les régions (select région en premier)
// ══════════════════════════════════════════════════════════════════════════════
if ($action === 'all_regions') {
    $s = $pdo->query("SELECT IDREG AS id, NOMREG AS label FROM region WHERE IDREG > 0 ORDER BY NOMREG ASC");
    ok(['regions' => $s->fetchAll(PDO::FETCH_ASSOC)]);
}

// ══════════════════════════════════════════════════════════════════════════════
// ACTION : districts — filtrés par région si region_id fourni
// ══════════════════════════════════════════════════════════════════════════════
if ($action === 'districts') {
    $rid = (int)($_GET['region_id'] ?? 0);
    if ($rid > 0) {
        $s = $pdo->prepare("SELECT IDDIST AS id, NOMDIST AS label FROM district WHERE IDREG = :rid AND IDDIST > 0 ORDER BY NOMDIST ASC");
        $s->execute([':rid' => $rid]);
    } else {
        $s = $pdo->query("SELECT IDDIST AS id, NOMDIST AS label FROM district WHERE IDDIST > 0 ORDER BY NOMDIST ASC");
    }
    ok(['districts' => $s->fetchAll(PDO::FETCH_ASSOC)]);
}

// ══════════════════════════════════════════════════════════════════════════════
// ACTION : regions — par district_id (gardée pour compatibilité)
// ══════════════════════════════════════════════════════════════════════════════
if ($action === 'regions') {
    if ($district_id <= 0) err('district_id requis.');
    $s = $pdo->prepare("SELECT r.IDREG AS id, r.NOMREG AS label FROM region r INNER JOIN district d ON d.IDREG = r.IDREG WHERE d.IDDIST = :did ORDER BY r.NOMREG ASC");
    $s->execute([':did' => $district_id]);
    ok(['regions' => $s->fetchAll(PDO::FETCH_ASSOC)]);
}

// ══════════════════════════════════════════════════════════════════════════════
// ACTION : stats_totaux
// ══════════════════════════════════════════════════════════════════════════════
if ($action === 'stats_totaux') {
    ok([
        //'total_centres'      => (int)$pdo->query("SELECT COUNT(*) FROM centre")->fetchColumn(),
        'total_centres' => (int)$pdo->query("SELECT COUNT(*) FROM centre")->fetchColumn(),
        'total_patients'     => (int)$pdo->query("SELECT COUNT(*) FROM patient")->fetchColumn(),
        'districts_couverts' => (int)$pdo->query("SELECT COUNT(DISTINCT IDDIST) FROM info_patient WHERE IDDIST > 0")->fetchColumn(),
    ]);
}

// ══════════════════════════════════════════════════════════════════════════════
// ACTION : stat_annuelle — UNE SEULE requête groupée par district
// ══════════════════════════════════════════════════════════════════════════════
if ($action === 'stat_annuelle') {
    set_time_limit(300); // 5 minutes max

    $dd = ($date_debut !== '') ? $date_debut : "{$annee}-01-01";
    $df = ($date_fin   !== '') ? $date_fin   : date('Y-m-d');//"{$annee}-12-31"

    // Filtre géographique optionnel
    $geoWhere = '';
    $geoParams = [];
    if ($district_id > 0) {
        $geoWhere = 'AND d.IDDIST = :did';
        $geoParams[':did'] = $district_id;
    } elseif ($region_id > 0) {
        $geoWhere = 'AND d.IDREG = :rid';
        $geoParams[':rid'] = $region_id;
    }

    // ── 1. Total centres par district (simple, rapide) ────────────────────────
    $s = $pdo->query("SELECT IDDIST, COUNT(DISTINCT IDCENTR) AS nb 
FROM centre 
WHERE IDCENTR > 0
GROUP BY IDDIST");
    $centresParDist = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $centresParDist[(int)$r['IDDIST']] = (int)$r['nb'];
    }

    // ── 2. Centres actifs par district (1 RDV calendrier dans la plage) ───────
    /*$s = $pdo->prepare("
        SELECT c.IDDIST, COUNT(DISTINCT c.IDCENTR) AS nb
          FROM centre c
         WHERE EXISTS (
               SELECT 1 FROM calendrier cal
                WHERE cal.IDCENTR = c.IDCENTR
                  AND cal.DATERAPEL BETWEEN :dd AND :df
         )
         GROUP BY c.IDDIST
    ");
    $s->execute([':dd' => $dd, ':df' => $df]);
    
    $centresActifsParDist = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $centresActifsParDist[(int)$r['IDDIST']] = (int)$r['nb'];
    }*/

   $s = $pdo->prepare("
       SELECT c.IDDIST, COUNT(DISTINCT c.IDCENTR) AS nb
         FROM centre c
        WHERE EXISTS (
              SELECT 1 
              FROM calendrier cal
              WHERE cal.IDCENTR = c.IDCENTR
                AND cal.DATERAPEL BETWEEN :dd AND :df
        )
        GROUP BY c.IDDIST
   ");
    
    $s->execute([':dd' => $dd, ':df' => $df]);
    
    $centresActifsParDist = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $centresActifsParDist[(int)$r['IDDIST']] = (int)$r['nb'];
    }

    // ── 3a. Total abonnés TOUS (sans filtre statut) ──────────────────────────
    $s = $pdo->prepare("
        SELECT ip.IDDIST, COUNT(DISTINCT ip.IDPAT) AS total_tous
          FROM info_patient ip
         WHERE ip.DATESAISIE BETWEEN :dd AND :df
           AND ip.IDDIST > 0
         GROUP BY ip.IDDIST
    ");
    $s->execute([':dd' => $dd, ':df' => $df]);
    $totalAbonnesParDist = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $totalAbonnesParDist[(int)$r['IDDIST']] = (int)$r['total_tous'];
    }

    // ── 3b. Abonnés ACTIFS (statut=1) + sexe par district ────────────────────
    $s = $pdo->prepare("
        SELECT ip.IDDIST,
                COUNT(DISTINCT ip.IDPAT) AS total_actifs,
                COUNT(DISTINCT CASE WHEN LOWER(ip.SEXEPAT) = 'm' THEN ip.IDPAT END) AS nb_M,
                COUNT(DISTINCT CASE WHEN LOWER(ip.SEXEPAT) = 'f' THEN ip.IDPAT END) AS nb_F
            FROM info_patient ip
            JOIN patient p ON p.IDPAT = ip.IDPAT
            WHERE p.statut = 1
            AND ip.DATESAISIE BETWEEN :dd AND :df
            AND ip.IDDIST > 0
            GROUP BY ip.IDDIST
    ");
    $s->execute([':dd' => $dd, ':df' => $df]);
    $abonnesParDist = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $abonnesParDist[(int)$r['IDDIST']] = [
            'actifs' => (int)$r['total_actifs'],
            'M'      => (int)$r['nb_M'],
            'F'      => (int)$r['nb_F'],
        ];
    }

    // ── 4. Tranches d'âge par district (calcul sur date de fin de plage) ──────
    $s = $pdo->prepare("
        SELECT ip.IDDIST,
               SUM(CASE WHEN ip.DATEPAT NOT IN ('0000-00-00','') AND ip.DATEPAT IS NOT NULL AND TIMESTAMPDIFF(MONTH, ip.DATEPAT, :ref1) BETWEEN 0  AND 11  THEN 1 ELSE 0 END) AS age_0_1,
               SUM(CASE WHEN ip.DATEPAT NOT IN ('0000-00-00','') AND ip.DATEPAT IS NOT NULL AND TIMESTAMPDIFF(MONTH, ip.DATEPAT, :ref2) BETWEEN 12 AND 35  THEN 1 ELSE 0 END) AS age_1_3,
               SUM(CASE WHEN ip.DATEPAT NOT IN ('0000-00-00','') AND ip.DATEPAT IS NOT NULL AND TIMESTAMPDIFF(MONTH, ip.DATEPAT, :ref3) BETWEEN 36 AND 59  THEN 1 ELSE 0 END) AS age_3_5,
               SUM(CASE WHEN ip.DATEPAT NOT IN ('0000-00-00','') AND ip.DATEPAT IS NOT NULL AND TIMESTAMPDIFF(MONTH, ip.DATEPAT, :ref4) BETWEEN 60 AND 107 THEN 1 ELSE 0 END) AS age_5_9,
               SUM(CASE WHEN ip.DATEPAT NOT IN ('0000-00-00','') AND ip.DATEPAT IS NOT NULL AND TIMESTAMPDIFF(MONTH, ip.DATEPAT, :ref5) >= 108             THEN 1 ELSE 0 END) AS age_9_plus
          FROM info_patient ip
          JOIN patient p ON p.IDPAT = ip.IDPAT
         WHERE p.statut = 1
           AND ip.DATESAISIE BETWEEN :dd AND :df
           AND ip.IDDIST > 0
         GROUP BY ip.IDDIST
    ");
    $s->execute([':ref1'=>$df,':ref2'=>$df,':ref3'=>$df,':ref4'=>$df,':ref5'=>$df,':dd'=>$dd,':df'=>$df]);
    $agesParDist = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $agesParDist[(int)$r['IDDIST']] = [
            'age_0_1'   => (int)$r['age_0_1'],
            'age_1_3'   => (int)$r['age_1_3'],
            'age_3_5'   => (int)$r['age_3_5'],
            'age_5_9'   => (int)$r['age_5_9'],
            'age_9_plus'=> (int)$r['age_9_plus'],
        ];
    }

    // ── 5a. RDV attendus par district (utilise l'index DATERAPEL2) ──────────
    $s = $pdo->prepare("
        SELECT IDDIST, COUNT(*) AS nb
          FROM calendrier
         WHERE DATERAPEL BETWEEN :dd AND :df
           AND IDDIST > 0
         GROUP BY IDDIST
    ");
    $s->execute([':dd' => $dd, ':df' => $df]);
    $rdvParDist = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $rdvParDist[(int)$r['IDDIST']] = ['attendus' => (int)$r['nb'], 'pris' => 0];
    }

    // ── 5b. RDV pris par district (PRESENCE dans la plage) ───────────────────
    // PRESENCE est stocké '0000-00-00' quand absent → on filtre >= '2000-01-01'
    $s = $pdo->prepare("
        SELECT IDDIST, COUNT(*) AS nb
          FROM calendrier
         WHERE PRESENCE IS NOT NULL
           AND PRESENCE <> '0000-00-00'
           AND PRESENCE BETWEEN :dd AND :df
           AND IDDIST > 0
         GROUP BY IDDIST
    ");
    $s->execute([':dd' => $dd, ':df' => $df]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $did = (int)$r['IDDIST'];
        if (!isset($rdvParDist[$did])) $rdvParDist[$did] = ['attendus' => 0, 'pris' => 0];
        $rdvParDist[$did]['pris'] = (int)$r['nb'];
    }

    // ── 6. Construire le mapping IDDIST → IDREG ──────────────────────────────
    $distToReg = [];
    foreach ($pdo->query("SELECT IDDIST, IDREG FROM district WHERE IDDIST > 0") as $r) {
        $distToReg[(int)$r['IDDIST']] = (int)$r['IDREG'];
    }

    $isPlage   = ($date_debut !== '' || $date_fin !== '');
    $modeDistrict = ($district_id > 0);  // true = 1 district précis
    $modeRegion   = (!$modeDistrict && $region_id > 0); // true = tous districts d'une région

    if ($modeDistrict) {
        // ════════════════════════════════════════════════════════════════════
        // VUE PAR DISTRICT : 1 seule ligne agrégée pour le district sélectionné
        // ════════════════════════════════════════════════════════════════════
        $nomDistrict = '';
        $r = $pdo->prepare("SELECT NOMDIST FROM district WHERE IDDIST = :did");
        $r->execute([':did' => $district_id]);
        $nomDistrict = (string)($r->fetchColumn() ?: "District $district_id");

        $tc  = $centresParDist[$district_id]       ?? 0;
        $ca  = $centresActifsParDist[$district_id] ?? 0;
        $ab  = $abonnesParDist[$district_id]        ?? ['actifs'=>0,'M'=>0,'F'=>0];
        $ag  = $agesParDist[$district_id]           ?? ['age_0_1'=>0,'age_1_3'=>0,'age_3_5'=>0,'age_5_9'=>0,'age_9_plus'=>0];
        $rv  = $rdvParDist[$district_id]            ?? ['attendus'=>0,'pris'=>0];
        $tot = $totalAbonnesParDist[$district_id]   ?? 0;
        $act = $ab['actifs'];
        $att = $rv['attendus'];
        $pris= $rv['pris'];

        $lignes = [[
            'district_id'      => $district_id,
            'district'         => $nomDistrict,
            'total_centres'    => $tc,
            'centres_actifs'   => $ca,
            'centres_inactifs' => max(0, $tc - $ca),
            'total_abonnes'    => $tot,
            'abonnes_actifs'   => $act,
            'abonnes_inactifs' => max(0, $tot - $act),
            'abonnes_M'        => $ab['M'],
            'abonnes_F'        => $ab['F'],
            'age_0_1'          => $ag['age_0_1'],
            'age_1_3'          => $ag['age_1_3'],
            'age_3_5'          => $ag['age_3_5'],
            'age_5_9'          => $ag['age_5_9'],
            'age_9_plus'       => $ag['age_9_plus'],
            'rdv_attendus'     => $att,
            'rdv_respectes'    => $pris,
            'rdv_manques'      => max(0, $att - $pris),
        ]];

        $keys = ['total_centres','centres_actifs','centres_inactifs',
                 'total_abonnes','abonnes_actifs','abonnes_inactifs',
                 'abonnes_M','abonnes_F','age_0_1','age_1_3','age_3_5','age_5_9',
                 'age_9_plus','rdv_attendus','rdv_respectes','rdv_manques'];
        $total = ['district_id'=>0,'district'=>$nomDistrict];
        foreach ($keys as $k) $total[$k] = array_sum(array_column($lignes, $k));

        ok(['annee'=>$annee,'date_debut'=>$dd,'date_fin'=>$df,
            'mode'=>'district','lignes'=>$lignes,'total'=>$total]);
    }

    if (!$modeRegion) {
        // ════════════════════════════════════════════════════════════════════
        // VUE PAR DÉFAUT : agréger par RÉGION
        // ════════════════════════════════════════════════════════════════════

        // Charger toutes les régions
        $allRegions = [];
        foreach ($pdo->query("SELECT IDREG AS id, NOMREG AS label FROM region WHERE IDREG > 0 ORDER BY NOMREG ASC") as $r) {
            $allRegions[(int)$r['id']] = $r['label'];
        }

        // Agréger les données par région
        $dataParReg = [];
        foreach ($centresParDist as $did => $nb) {
            $rid = $distToReg[$did] ?? 0; if (!$rid) continue;
            $dataParReg[$rid]['total_centres']    = ($dataParReg[$rid]['total_centres']    ?? 0) + $nb;
        }
        foreach ($centresActifsParDist as $did => $nb) {
            $rid = $distToReg[$did] ?? 0; if (!$rid) continue;
            $dataParReg[$rid]['centres_actifs']   = ($dataParReg[$rid]['centres_actifs']   ?? 0) + $nb;
        }
        foreach ($totalAbonnesParDist as $did => $nb) {
            $rid = $distToReg[$did] ?? 0; if (!$rid) continue;
            $dataParReg[$rid]['total_abonnes']    = ($dataParReg[$rid]['total_abonnes']    ?? 0) + $nb;
        }
        foreach ($abonnesParDist as $did => $ab) {
            $rid = $distToReg[$did] ?? 0; if (!$rid) continue;
            $dataParReg[$rid]['abonnes_actifs']   = ($dataParReg[$rid]['abonnes_actifs']   ?? 0) + $ab['actifs'];
            $dataParReg[$rid]['abonnes_M']        = ($dataParReg[$rid]['abonnes_M']        ?? 0) + $ab['M'];
            $dataParReg[$rid]['abonnes_F']        = ($dataParReg[$rid]['abonnes_F']        ?? 0) + $ab['F'];
        }
        foreach ($agesParDist as $did => $ag) {
            $rid = $distToReg[$did] ?? 0; if (!$rid) continue;
            foreach (['age_0_1','age_1_3','age_3_5','age_5_9','age_9_plus'] as $k) {
                $dataParReg[$rid][$k] = ($dataParReg[$rid][$k] ?? 0) + ($ag[$k] ?? 0);
            }
        }
        foreach ($rdvParDist as $did => $rv) {
            $rid = $distToReg[$did] ?? 0; if (!$rid) continue;
            $dataParReg[$rid]['rdv_attendus']     = ($dataParReg[$rid]['rdv_attendus']     ?? 0) + $rv['attendus'];
            $dataParReg[$rid]['rdv_respectes']    = ($dataParReg[$rid]['rdv_respectes']    ?? 0) + $rv['pris'];
        }

        $lignes = [];
        foreach ($allRegions as $rid => $nomReg) {
            $d = $dataParReg[$rid] ?? [];
            $tc  = $d['total_centres']  ?? 0;
            $ca  = $d['centres_actifs'] ?? 0;
            $tot = $d['total_abonnes']  ?? 0;
            $act = $d['abonnes_actifs'] ?? 0;
            $att = $d['rdv_attendus']   ?? 0;
            $pris= $d['rdv_respectes']  ?? 0;
            if ($isPlage && $tot === 0 && $att === 0 && $ca === 0) continue;
            $lignes[] = [
                'district_id'      => $rid,
                'district'         => $nomReg,
                'total_centres'    => $tc,
                'centres_actifs'   => $ca,
                'centres_inactifs' => max(0, $tc - $ca),
                'total_abonnes'    => $tot,
                'abonnes_actifs'   => $act,
                'abonnes_inactifs' => max(0, $tot - $act),
                'abonnes_M'        => $d['abonnes_M']   ?? 0,
                'abonnes_F'        => $d['abonnes_F']   ?? 0,
                'age_0_1'          => $d['age_0_1']     ?? 0,
                'age_1_3'          => $d['age_1_3']     ?? 0,
                'age_3_5'          => $d['age_3_5']     ?? 0,
                'age_5_9'          => $d['age_5_9']     ?? 0,
                'age_9_plus'       => $d['age_9_plus']  ?? 0,
                'rdv_attendus'     => $att,
                'rdv_respectes'    => $pris,
                'rdv_manques'      => max(0, $att - $pris),
            ];
        }

    } else {
        // ════════════════════════════════════════════════════════════════════
        // VUE PAR RÉGION : agréger tous les districts de la région sélectionnée
        // ════════════════════════════════════════════════════════════════════
        $nomRegion = '';
        $r = $pdo->prepare("SELECT NOMREG FROM region WHERE IDREG = :rid");
        $r->execute([':rid' => $region_id]);
        $nomRegion = (string)($r->fetchColumn() ?: "Région $region_id");

        // Récupérer les districts de cette région
        $s = $pdo->prepare("SELECT IDDIST, NOMDIST FROM district WHERE IDREG = :rid AND IDDIST > 0 ORDER BY NOMDIST ASC");
        $s->execute([':rid' => $region_id]);
        $allDistricts = $s->fetchAll(PDO::FETCH_ASSOC);

        $lignes = [];
        foreach ($allDistricts as $dist) {
            $did = (int)$dist['IDDIST'];
            $tc  = $centresParDist[$did]       ?? 0;
            $ca  = $centresActifsParDist[$did] ?? 0;
            $ab  = $abonnesParDist[$did]       ?? ['actifs'=>0,'M'=>0,'F'=>0];
            $ag  = $agesParDist[$did]          ?? ['age_0_1'=>0,'age_1_3'=>0,'age_3_5'=>0,'age_5_9'=>0,'age_9_plus'=>0];
            $rv  = $rdvParDist[$did]           ?? ['attendus'=>0,'pris'=>0];
            $tot = $totalAbonnesParDist[$did]  ?? 0;
            $act = $ab['actifs'];
            $att = $rv['attendus'];
            $pris= $rv['pris'];
            if ($isPlage && $tot === 0 && $att === 0 && $ca === 0) continue;
            $lignes[] = [
                'district_id'      => $did,
                'district'         => $dist['NOMDIST'],
                'region_label'     => $nomRegion,
                'total_centres'    => $tc,
                'centres_actifs'   => $ca,
                'centres_inactifs' => max(0, $tc - $ca),
                'total_abonnes'    => $tot,
                'abonnes_actifs'   => $act,
                'abonnes_inactifs' => max(0, $tot - $act),
                'abonnes_M'        => $ab['M'],
                'abonnes_F'        => $ab['F'],
                'age_0_1'          => $ag['age_0_1'],
                'age_1_3'          => $ag['age_1_3'],
                'age_3_5'          => $ag['age_3_5'],
                'age_5_9'          => $ag['age_5_9'],
                'age_9_plus'       => $ag['age_9_plus'],
                'rdv_attendus'     => $att,
                'rdv_respectes'    => $pris,
                'rdv_manques'      => max(0, $att - $pris),
            ];
        }
    }

    // ── 7. Ligne TOTAL ────────────────────────────────────────────────────────
    $keys = ['total_centres','centres_actifs','centres_inactifs',
             'total_abonnes','abonnes_actifs','abonnes_inactifs',
             'abonnes_M','abonnes_F','age_0_1','age_1_3','age_3_5','age_5_9',
             'age_9_plus','rdv_attendus','rdv_respectes','rdv_manques'];
    $totalLabel = $modeRegion ? ($nomRegion ?? 'TOTAL RÉGION') : 'TOTAL GÉNÉRAL';
    $total = ['district_id'=>0,'district'=>$totalLabel];
    foreach ($keys as $k) $total[$k] = array_sum(array_column($lignes, $k));

    ok(['annee'=>$annee,'date_debut'=>$dd,'date_fin'=>$df,
        'mode'=> $modeRegion ? 'region' : 'global',
        'lignes'=>$lignes,'total'=>$total]);
}

// ══════════════════════════════════════════════════════════════════════════════
// ACTION : graph_mensuel — données mensuelles pour le graphique
// type=annuel      → 12 mois de l'année (Jan–Déc)
// type=ce_mois     → jours du mois courant
// type=mois_passe  → jours du mois précédent
// type=mois_surpasse → jours du mois d'il y a 2 mois
// ══════════════════════════════════════════════════════════════════════════════
if ($action === 'graph_mensuel') {

    set_time_limit(300);

    $type      = $_GET['type'] ?? 'annuel';
    $geoWhere  = '';
    $geoParams = [];

    if ($district_id > 0) {
        $geoWhere = 'AND ip.IDDIST = :did';
        $geoParams[':did'] = $district_id;
    } elseif ($region_id > 0) {
        $geoWhere = 'AND c.IDREG = :rid';
        $geoParams[':rid'] = $region_id;
    }

    $MOIS_LABELS = ['','Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc'];

    if ($type === 'annuel') {

        $dateStart = "$annee-01-01";
        $dateEnd   = "$annee-12-31";

        // 🔹 1. TOTAL CENTRES (1 seule fois)
        $total_centres = (int)$pdo->query("SELECT COUNT(*) FROM centre")->fetchColumn();

        // 🔹 2. ABONNES
        $sqlAbonnes = "
            SELECT 
                MONTH(ip.DATESAISIE) as mois,
                COUNT(DISTINCT ip.IDPAT) as total_abonnes,
                COUNT(DISTINCT CASE WHEN p.statut = 1 THEN ip.IDPAT END) as abonnes_actifs
            FROM info_patient ip
            LEFT JOIN patient p ON p.IDPAT = ip.IDPAT
            WHERE ip.DATESAISIE BETWEEN :d1 AND :d2
            AND ip.IDDIST > 0
            GROUP BY mois
        ";

        $stmt = $pdo->prepare($sqlAbonnes);
        $stmt->execute(array_merge([
            ':d1' => $dateStart,
            ':d2' => $dateEnd
        ], $geoParams));

        $abonnes = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $abonnes[(int)$row['mois']] = $row;
        }

        // 🔹 3. RDV
        $sqlRdv = "
            SELECT 
                MONTH(DATERAPEL) as mois,
                COUNT(*) as rdv_attendus,
                SUM(CASE WHEN PRESENCE IS NOT NULL THEN 1 ELSE 0 END) as rdv_respectes
            FROM calendrier c
            WHERE DATERAPEL BETWEEN :d1 AND :d2
            AND c.IDDIST > 0
            GROUP BY mois
        ";

        $stmt = $pdo->prepare($sqlRdv);
        $stmt->execute([
            ':d1' => $dateStart,
            ':d2' => $dateEnd
        ]);

        $rdv = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $rdv[(int)$row['mois']] = $row;
        }

        // 🔹 4. CENTRES ACTIFS
        $sqlCentres = "
            SELECT 
                MONTH(cal.DATERAPEL) as mois,
                COUNT(DISTINCT cal.IDCENTR) as centres_actifs
            FROM calendrier cal
            WHERE cal.DATERAPEL BETWEEN :d1 AND :d2
            GROUP BY mois
        ";

        $stmt = $pdo->prepare($sqlCentres);
        $stmt->execute([
            ':d1' => $dateStart,
            ':d2' => $dateEnd
        ]);

        $centres = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $centres[(int)$row['mois']] = $row;
        }

        // 🔹 5. FORMAT FINAL (12 mois)
        $moisData = [];

        for ($m = 1; $m <= 12; $m++) {

            $ta = $abonnes[$m]['total_abonnes'] ?? 0;
            $aa = $abonnes[$m]['abonnes_actifs'] ?? 0;
            $rdvA = $rdv[$m]['rdv_attendus'] ?? 0;
            $rdvR = $rdv[$m]['rdv_respectes'] ?? 0;
            $ca = $centres[$m]['centres_actifs'] ?? 0;

            $moisData[] = [
                'mois'           => $m,
                'label'          => $MOIS_LABELS[$m],
                'total_centres'  => $total_centres,
                'centres_actifs' => $ca,
                'total_abonnes'  => $ta,
                'abonnes_actifs' => $aa,
                'rdv_attendus'   => $rdvA,
                'rdv_respectes'  => $rdvR,
                'rdv_manques'    => max(0, $rdvA - $rdvR),
            ];
        }

        ok([
            'type'  => $type,
            'annee' => $annee,
            'mois'  => $moisData
        ]);

    } else {

        // 🔥 Version simplifiée (évite surcharge)
        $today = new DateTime();

        if ($type === 'ce_mois') {
            $ref = clone $today;
        } elseif ($type === 'mois_passe') {
            $ref = (clone $today)->modify('-1 month');
        } else {
            $ref = (clone $today)->modify('-2 months');
        }

        $mRef = (int)$ref->format('m');
        $yRef = (int)$ref->format('Y');

        $dateStart = $ref->format('Y-m-01');
        $dateEnd   = $ref->format('Y-m-t');

        // 👉 Une seule requête pour ce cas
        $sql = "
            SELECT 
                COUNT(DISTINCT ip.IDPAT) as total_abonnes,
                COUNT(DISTINCT CASE WHEN p.statut = 1 THEN ip.IDPAT END) as abonnes_actifs
            FROM info_patient ip
            LEFT JOIN patient p ON p.IDPAT = ip.IDPAT
            WHERE ip.DATESAISIE BETWEEN :d1 AND :d2
            AND ip.IDDIST > 0
        ";

        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ':d1' => $dateStart,
            ':d2' => $dateEnd
        ]);

        $data = $stmt->fetch(PDO::FETCH_ASSOC);

        ok([
            'type'  => $type,
            'annee' => $yRef,
            'mois'  => [[
                'mois'           => $mRef,
                'label'          => $MOIS_LABELS[$mRef],
                'total_centres'  => (int)$pdo->query("SELECT COUNT(*) FROM centre")->fetchColumn(),
                'centres_actifs' => 0,
                'total_abonnes'  => (int)$data['total_abonnes'],
                'abonnes_actifs' => (int)$data['abonnes_actifs'],
                'rdv_attendus'   => 0,
                'rdv_respectes'  => 0,
                'rdv_manques'    => 0
            ]]
        ]);
    }
}

// ══════════════════════════════════════════════════════════════════════════════
// ACTION : centres_district — stats de chaque centre d'un district
// ══════════════════════════════════════════════════════════════════════════════
if ($action === 'centres_district') {
    set_time_limit(300);
    if ($district_id <= 0) err('district_id requis.');

    $dd = ($date_debut !== '') ? $date_debut : "{$annee}-01-01";
    $df = ($date_fin   !== '') ? $date_fin   : date('Y-m-d'); //"{$annee}-12-31"

    // Liste des centres du district
    $sCentres = $pdo->prepare("SELECT IDCENTR, NOMCENTR FROM centre WHERE IDDIST = :did ORDER BY NOMCENTR ASC");
    $sCentres->execute([':did' => $district_id]);
    $allCentres = $sCentres->fetchAll(PDO::FETCH_ASSOC);

    // Total abonnés par centre
    $s = $pdo->prepare("SELECT ip.IDCENTR, COUNT(DISTINCT ip.IDPAT) AS nb FROM info_patient ip WHERE ip.DATESAISIE BETWEEN :dd AND :df AND ip.IDDIST = :did GROUP BY ip.IDCENTR");
    $s->execute([':dd'=>$dd,':df'=>$df,':did'=>$district_id]);
    $totalAbCentre = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) $totalAbCentre[(int)$r['IDCENTR']] = (int)$r['nb'];

    // Abonnés actifs + sexe par centre
    $s = $pdo->prepare("SELECT ip.IDCENTR, COUNT(DISTINCT ip.IDPAT) AS actifs, COUNT(DISTINCT CASE WHEN ip.SEXEPAT='M' THEN ip.IDPAT END) AS nb_M, COUNT(DISTINCT CASE WHEN ip.SEXEPAT='F' THEN ip.IDPAT END) AS nb_F FROM info_patient ip JOIN patient p ON p.IDPAT=ip.IDPAT WHERE p.statut=1 AND ip.DATESAISIE BETWEEN :dd AND :df AND ip.IDDIST=:did GROUP BY ip.IDCENTR");
    $s->execute([':dd'=>$dd,':df'=>$df,':did'=>$district_id]);
    $abCentre = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) $abCentre[(int)$r['IDCENTR']] = ['actifs'=>(int)$r['actifs'],'M'=>(int)$r['nb_M'],'F'=>(int)$r['nb_F']];

    // Tranches d'âge par centre
    $s = $pdo->prepare("SELECT ip.IDCENTR,
        SUM(CASE WHEN ip.DATEPAT NOT IN ('0000-00-00','') AND ip.DATEPAT IS NOT NULL AND TIMESTAMPDIFF(MONTH,ip.DATEPAT,:ref1) BETWEEN 0 AND 11 THEN 1 ELSE 0 END) AS age_0_1,
        SUM(CASE WHEN ip.DATEPAT NOT IN ('0000-00-00','') AND ip.DATEPAT IS NOT NULL AND TIMESTAMPDIFF(MONTH,ip.DATEPAT,:ref2) BETWEEN 12 AND 35 THEN 1 ELSE 0 END) AS age_1_3,
        SUM(CASE WHEN ip.DATEPAT NOT IN ('0000-00-00','') AND ip.DATEPAT IS NOT NULL AND TIMESTAMPDIFF(MONTH,ip.DATEPAT,:ref3) BETWEEN 36 AND 59 THEN 1 ELSE 0 END) AS age_3_5,
        SUM(CASE WHEN ip.DATEPAT NOT IN ('0000-00-00','') AND ip.DATEPAT IS NOT NULL AND TIMESTAMPDIFF(MONTH,ip.DATEPAT,:ref4) BETWEEN 60 AND 107 THEN 1 ELSE 0 END) AS age_5_9,
        SUM(CASE WHEN ip.DATEPAT NOT IN ('0000-00-00','') AND ip.DATEPAT IS NOT NULL AND TIMESTAMPDIFF(MONTH,ip.DATEPAT,:ref5) >= 108 THEN 1 ELSE 0 END) AS age_9_plus
        FROM info_patient ip JOIN patient p ON p.IDPAT=ip.IDPAT
        WHERE p.statut=1 AND ip.DATESAISIE BETWEEN :dd AND :df AND ip.IDDIST=:did GROUP BY ip.IDCENTR");
    $s->execute([':ref1'=>$df,':ref2'=>$df,':ref3'=>$df,':ref4'=>$df,':ref5'=>$df,':dd'=>$dd,':df'=>$df,':did'=>$district_id]);
    $ageCentre = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) $ageCentre[(int)$r['IDCENTR']] = ['age_0_1'=>(int)$r['age_0_1'],'age_1_3'=>(int)$r['age_1_3'],'age_3_5'=>(int)$r['age_3_5'],'age_5_9'=>(int)$r['age_5_9'],'age_9_plus'=>(int)$r['age_9_plus']];

    // RDV par centre
    $s = $pdo->prepare("SELECT IDCENTR, COUNT(*) AS nb FROM calendrier WHERE DATERAPEL BETWEEN :dd AND :df AND IDDIST=:did GROUP BY IDCENTR");
    $s->execute([':dd'=>$dd,':df'=>$df,':did'=>$district_id]);
    $rdvAttCentre = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) $rdvAttCentre[(int)$r['IDCENTR']] = (int)$r['nb'];

    $s = $pdo->prepare("SELECT IDCENTR, COUNT(*) AS nb FROM calendrier WHERE PRESENCE BETWEEN :dd AND :df AND IDDIST=:did GROUP BY IDCENTR");
    $s->execute([':dd'=>$dd,':df'=>$df,':did'=>$district_id]);
    $rdvPrisCentre = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) $rdvPrisCentre[(int)$r['IDCENTR']] = (int)$r['nb'];

    // Assembler
    $centres = [];
    foreach ($allCentres as $ctr) {
        $cid  = (int)$ctr['IDCENTR'];
        $tot  = $totalAbCentre[$cid] ?? 0;
        $ab   = $abCentre[$cid]      ?? ['actifs'=>0,'M'=>0,'F'=>0];
        $ag   = $ageCentre[$cid]     ?? ['age_0_1'=>0,'age_1_3'=>0,'age_3_5'=>0,'age_5_9'=>0,'age_9_plus'=>0];
        $att  = $rdvAttCentre[$cid]  ?? 0;
        $pris = $rdvPrisCentre[$cid] ?? 0;
        $centres[] = [
            'centre_id'        => $cid,
            'centre'           => $ctr['NOMCENTR'],
            'total_abonnes'    => $tot,
            'abonnes_actifs'   => $ab['actifs'],
            'abonnes_inactifs' => max(0, $tot - $ab['actifs']),
            'abonnes_M'        => $ab['M'],
            'abonnes_F'        => $ab['F'],
            'age_0_1'          => $ag['age_0_1'],
            'age_1_3'          => $ag['age_1_3'],
            'age_3_5'          => $ag['age_3_5'],
            'age_5_9'          => $ag['age_5_9'],
            'age_9_plus'       => $ag['age_9_plus'],
            'rdv_attendus'     => $att,
            'rdv_respectes'    => $pris,
            'rdv_manques'      => max(0, $att - $pris),
        ];
    }
    ok(['district_id'=>$district_id,'annee'=>$annee,'date_debut'=>$dd,'date_fin'=>$df,'centres'=>$centres]);
}


// ══════════════════════════════════════════════════════════════════════════════
// ACTION : abonnes_centre — liste des abonnés d'un centre avec détails vaccin
// ══════════════════════════════════════════════════════════════════════════════
if ($action === 'abonnes_centre') {
    set_time_limit(300);
    $centre_id = intParam('centre_id');
    if ($centre_id <= 0) err('centre_id requis.');

    $dd = ($date_debut !== '') ? $date_debut : "{$annee}-01-01";
    $df = ($date_fin   !== '') ? $date_fin   : date('Y-m-d');

    $s = $pdo->prepare("
        SELECT
            ip.IDPAT            AS id,
            ip.NOMPAT           AS nom,
            ip.PRENOMPAT        AS prenom,
            ip.DATEPAT          AS date_naissance,
            ip.NUMEROPAT           AS telephone,
            v.NOMVAC            AS nom_vaccin,
            cal.DATERAPEL       AS date_rappel,
            CASE
                WHEN cal.PRESENCE IS NOT NULL
                 AND cal.PRESENCE <> '0000-00-00'
                THEN 1 ELSE 0
            END                 AS rdv_respecte
        FROM info_patient ip
        JOIN patient p        ON p.IDPAT    = ip.IDPAT
        LEFT JOIN calendrier cal ON cal.IDPAT   = ip.IDPAT
                                AND cal.IDCENTR = ip.IDCENTR
                                AND cal.DATERAPEL BETWEEN :dd AND :df
        LEFT JOIN vaccin v    ON v.IDVAC    = cal.IDVAC
        WHERE ip.IDCENTR = :cid
          AND ip.DATESAISIE BETWEEN :dd2 AND :df2
        ORDER BY ip.NOMPAT ASC, ip.PRENOMPAT ASC
    ");
    $s->execute([':cid'=>$centre_id,':dd'=>$dd,':df'=>$df,':dd2'=>$dd,':df2'=>$df]);
    $rows = $s->fetchAll(PDO::FETCH_ASSOC);

    $abonnes = [];
    foreach ($rows as $r) {
        $pid = (int)$r['id'];
        if (!isset($abonnes[$pid])) {
            $abonnes[$pid] = [
                'id'            => $pid,
                'nom'           => trim($r['nom'] ?? ''),
                'prenom'        => trim($r['prenom'] ?? ''),
                'date_naissance'=> $r['date_naissance'] ?? '',
                'telephone'     => trim($r['telephone'] ?? ''),
                'nom_vaccin'    => $r['nom_vaccin'] ?? '',
                'date_rappel'   => $r['date_rappel'] ?? '',
                'rdv_respecte'  => (int)($r['rdv_respecte'] ?? 0),
            ];
        } elseif (!empty($r['nom_vaccin']) && empty($abonnes[$pid]['nom_vaccin'])) {
            $abonnes[$pid]['nom_vaccin']   = $r['nom_vaccin'];
            $abonnes[$pid]['date_rappel']  = $r['date_rappel'] ?? '';
            $abonnes[$pid]['rdv_respecte'] = (int)($r['rdv_respecte'] ?? 0);
        }
    }
    ok(['centre_id'=>$centre_id,'abonnes'=>array_values($abonnes)]);
}

// ══════════════════════════════════════════════════════════════════════════════
// ACTION : carnet_abonne — calendrier vaccinal complet d'un abonné
// ══════════════════════════════════════════════════════════════════════════════
if ($action === 'carnet_abonne') {
    $idpat = intParam('idpat');
    if ($idpat <= 0) err('idpat requis.');

    $s = $pdo->prepare("
        SELECT
            v.NOMVAC            AS nom_vaccin,
            cal.DATERAPEL       AS date_rdv,
            CASE
                WHEN cal.PRESENCE IS NOT NULL AND cal.PRESENCE <> '0000-00-00'
                THEN cal.PRESENCE ELSE ''
            END                 AS date_presence,
            COALESCE(cal.LOVAC,'') AS lot
        FROM calendrier cal
        LEFT JOIN vaccin v ON v.IDVAC = cal.IDVAC
        WHERE cal.IDPAT = :idpat
        ORDER BY cal.DATERAPEL ASC
    ");
    $s->execute([':idpat' => $idpat]);
    ok(['idpat' => $idpat, 'lignes' => $s->fetchAll(PDO::FETCH_ASSOC)]);
}

// ══════════════════════════════════════════════════════════════════════════════
// DISPATCH PAR DÉFAUT — 3 périodes mensuelles
// ══════════════════════════════════════════════════════════════════════════════
function buildWhere(int $annee, int $mois, int $district_id, int $region_id, array &$bindings): string {
    $clauses = [];
    if ($mois > 0) {
        $clauses[] = 'YEAR(ab.DATE_ABONN) = :annee AND MONTH(ab.DATE_ABONN) = :mois';
        $bindings[':annee'] = $annee; $bindings[':mois'] = $mois;
    } else {
        $clauses[] = 'YEAR(ab.DATE_ABONN) = :annee'; $bindings[':annee'] = $annee;
    }
    if ($region_id > 0)   { $clauses[] = 'ip.IDREG  = :region_id';   $bindings[':region_id']   = $region_id; }
    elseif ($district_id > 0) { $clauses[] = 'ip.IDDIST = :district_id'; $bindings[':district_id'] = $district_id; }
    return implode(' AND ', $clauses);
}

function fetchPatients(PDO $pdo, int $annee, int $mois, int $district_id, int $region_id): array {
    $bindings = [];
    $where = buildWhere($annee, $mois, $district_id, $region_id, $bindings);
    $sql = "
        SELECT ip.IDPAT, ip.NOMPAT, ip.PRENOMPAT, ip.NUMEROPAT, ip.IDCENTR, ip.IDDIST, ip.IDREG,
               c.NOMCENTR AS nom_centre, d.NOMDIST AS nom_district, r.NOMREG AS nom_region,
               CASE WHEN EXISTS (SELECT 1 FROM calendrier cal WHERE cal.IDPAT=ip.IDPAT AND cal.IDCENTR=ip.IDCENTR AND cal.PRESENCE IS NOT NULL AND cal.PRESENCE<>'0000-00-00') THEN 1 ELSE 0 END AS presence,
               CASE WHEN EXISTS (SELECT 1 FROM calendrier cal WHERE cal.IDPAT=ip.IDPAT AND cal.IDVAC IS NOT NULL AND cal.IDVAC>0) THEN 1 ELSE 0 END AS vaccin_programme,
               CASE WHEN EXISTS (SELECT 1 FROM calendrier cal WHERE cal.IDPAT=ip.IDPAT AND cal.IDVAC IS NOT NULL AND cal.IDVAC>0 AND cal.PRESENCE IS NOT NULL AND cal.PRESENCE<>'0000-00-00') THEN 1 ELSE 0 END AS vaccin_pris,
               ab.DATE_ABONN
        FROM t_abonnement ab
        INNER JOIN info_patient ip ON ip.IDPAT = ab.IDPAT
        LEFT  JOIN centre c ON c.IDCENTR = ip.IDCENTR
        LEFT  JOIN district d ON d.IDDIST = ip.IDDIST
        LEFT  JOIN region r ON r.IDREG = ip.IDREG
        WHERE {$where}
        ORDER BY d.NOMDIST ASC, c.NOMCENTR ASC, ip.NOMPAT ASC
    ";
    $stmt = $pdo->prepare($sql); $stmt->execute($bindings);
    return $stmt->fetchAll();
}

function computeStats(array $rows): array {
    $total = count($rows); $p0=$p1=$vProg=$vPris=$vNonPris=0;
    foreach ($rows as $r) {
        if ((int)$r['presence']===0) $p0++;
        if ((int)$r['presence']===1) $p1++;
        if ((int)$r['vaccin_programme']===1) $vProg++;
        if ((int)$r['vaccin_pris']===1) $vPris++;
        if ((int)$r['vaccin_programme']===1 && (int)$r['vaccin_pris']===0) $vNonPris++;
    }
    $pct = fn(int $v): float => $total > 0 ? round(($v/$total)*100,1) : 0.0;
    return ['total'=>$total,'presence_0'=>$p0,'presence_0_pct'=>$pct($p0),'presence_1'=>$p1,'presence_1_pct'=>$pct($p1),'vaccin_programme'=>$vProg,'vaccin_programme_pct'=>$pct($vProg),'vaccin_pris'=>$vPris,'vaccin_pris_pct'=>$pct($vPris),'vaccin_non_pris'=>$vNonPris,'vaccin_non_pris_pct'=>$pct($vNonPris)];
}

function prevMonth(int $mois, int $annee): array {
    return $mois === 1 ? ['mois'=>12,'annee'=>$annee-1] : ['mois'=>$mois-1,'annee'=>$annee];
}

function formatRows(array $rows): array {
    return array_map(static fn($r) => ['id'=>(int)$r['IDPAT'],'nom'=>trim($r['NOMPAT'].' '.$r['PRENOMPAT']),'numero'=>$r['NUMEROPAT']??'','centre'=>$r['nom_centre']??'','district'=>$r['nom_district']??'','region'=>$r['nom_region']??'','id_centre'=>(int)($r['IDCENTR']??0),'id_district'=>(int)($r['IDDIST']??0),'id_region'=>(int)($r['IDREG']??0),'presence'=>(int)$r['presence'],'vaccin_programme'=>(int)$r['vaccin_programme'],'vaccin_pris'=>(int)$r['vaccin_pris'],'date_abonnement'=>$r['DATE_ABONN']??''], $rows);
}

$prev      = prevMonth($mois, $annee);
$pprev     = prevMonth($prev['mois'], $prev['annee']);
$rowsCurr  = fetchPatients($pdo, $annee,           $mois,           $district_id, $region_id);
$rowsPrev  = fetchPatients($pdo, $prev['annee'],   $prev['mois'],   $district_id, $region_id);
$rowsPPrev = fetchPatients($pdo, $pprev['annee'],  $pprev['mois'],  $district_id, $region_id);

ok([
    'annee'=>$annee,'district_id'=>$district_id,'region_id'=>$region_id,
    'ce_mois'        =>['mois'=>$mois,          'annee'=>$annee,          'label'=>sprintf('%02d/%d',$mois,$annee),                  'patients'=>formatRows($rowsCurr), 'stats'=>computeStats($rowsCurr)],
    'mois_precedent' =>['mois'=>$prev['mois'],  'annee'=>$prev['annee'],  'label'=>sprintf('%02d/%d',$prev['mois'],$prev['annee']),   'patients'=>formatRows($rowsPrev), 'stats'=>computeStats($rowsPrev)],
    'mois_surpasse'  =>['mois'=>$pprev['mois'], 'annee'=>$pprev['annee'], 'label'=>sprintf('%02d/%d',$pprev['mois'],$pprev['annee']), 'patients'=>formatRows($rowsPPrev),'stats'=>computeStats($rowsPPrev)],
]);