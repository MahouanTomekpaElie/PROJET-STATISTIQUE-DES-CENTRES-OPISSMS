<?php
// ═══════════════════════════════════════════════════════════════════════════════
// backend/api/centres/affiche_centres.php  — VERSION CORRIGÉE PRODUCTION
// ═══════════════════════════════════════════════════════════════════════════════

// ── CORRECTION 1 : Affichage des erreurs réactivé pour diagnostic ─────────────
// ⚠️  Retirer ces 3 lignes une fois le problème résolu
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, X-Requested-With");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }

set_error_handler(function (int $errno, string $errstr) {
    http_response_code(500);
    echo json_encode(['success'=>false,'message'=>"Erreur serveur [$errno]: $errstr",'data'=>null]);
    exit;
});
set_exception_handler(function (Throwable $e) {
    http_response_code(500);
    echo json_encode(['success'=>false,'message'=>$e->getMessage(),'data'=>null]);
    exit;
});

// ── CORRECTION 2 : Vérification du chemin database.php ────────────────────────
$dbPath = __DIR__ . '/../../config/database.php';
if (!file_exists($dbPath)) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => "Fichier database.php introuvable. Chemin tenté : $dbPath",
        'data'    => null
    ]);
    exit;
}
require_once $dbPath;

// ── CORRECTION 3 : Connexion DB avec gestion d'erreur explicite ───────────────
try {
    $pdo = getDBConnection();
    // Forcer le mode d'erreur PDO pour capturer toutes les exceptions SQL
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    // CORRECTION 4 : Forcer FETCH_ASSOC par défaut (évite les doublons num+assoc)
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => "Connexion base de données impossible : " . $e->getMessage(),
        'data'    => null
    ]);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

// ── CORRECTION 5 : "mixed" retiré — compatible PHP 7.4+ et PHP 8.x ───────────
function sendResponse($data, string $message = '', int $code = 200): void {
    http_response_code($code);
    echo json_encode(
        ['success' => $code < 400, 'message' => $message, 'data' => $data],
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
    );
    exit;
}

function getBody(): array {
    $raw = file_get_contents('php://input');
    if (empty($raw)) return [];
    $d = json_decode($raw, true);
    if (json_last_error() !== JSON_ERROR_NONE) sendResponse(null, 'Body JSON invalide.', 400);
    return $d ?? [];
}
function clean(string $v): string {
    return htmlspecialchars(strip_tags(trim($v)), ENT_QUOTES, 'UTF-8');
}
function intGet(string $k, int $d = 0): int {
    return isset($_GET[$k]) ? max(0, (int)$_GET[$k]) : $d;
}
function strGet(string $k, string $d = ''): string {
    return isset($_GET[$k]) ? trim($_GET[$k]) : $d;
}
function natureLabel(int $id): string {
    return match($id) {
        1 => 'Public', 2 => 'Semi-privé', 3 => 'Privé', 4 => 'École',
        default => 'Inconnu'
    };
}

// ═══════════════════════════════════════════════════════════════════════════════
// GET
// ═══════════════════════════════════════════════════════════════════════════════
if ($method === 'GET') {

    $action = strGet('action');
    $id     = intGet('id');

    // ── stats ─────────────────────────────────────────────────────────────────
    if ($action === 'stats') {
        $total      = (int)$pdo->query("SELECT COUNT(*) FROM centre")->fetchColumn();
        $stmtNat    = $pdo->query("SELECT NATURECENTRE_ID, COUNT(*) AS nb FROM centre GROUP BY NATURECENTRE_ID ORDER BY NATURECENTRE_ID");
        $natures    = [];
        foreach ($stmtNat->fetchAll() as $row) {
            $natures[] = [
                'id'    => (int)$row['NATURECENTRE_ID'],
                'label' => natureLabel((int)$row['NATURECENTRE_ID']),
                'nb'    => (int)$row['nb']
            ];
        }
        $stmtTop            = $pdo->query("SELECT d.NOMDIST, COUNT(c.IDCENTR) AS nb FROM centre c LEFT JOIN district d ON d.IDDIST=c.IDDIST GROUP BY c.IDDIST ORDER BY nb DESC LIMIT 5");
        $top_districts      = $stmtTop->fetchAll();
        $avec_gps           = (int)$pdo->query("SELECT COUNT(*) FROM centre WHERE LAT!='0' AND LAT!='' AND LON!='0' AND LON!=''")->fetchColumn();
        $affectes           = (int)$pdo->query("SELECT COUNT(DISTINCT id_centre) FROM affectation_entreprise WHERE statut=1")->fetchColumn();
        $districts_couverts = (int)$pdo->query("SELECT COUNT(DISTINCT IDDIST) FROM centre")->fetchColumn();

        sendResponse([
            'total'              => $total,
            'avec_gps'           => $avec_gps,
            'affectes'           => $affectes,
            'districts_couverts' => $districts_couverts,
            'natures'            => $natures,
            'top_districts'      => $top_districts
        ], "Statistiques récupérées.");
    }

    // ── liste districts ───────────────────────────────────────────────────────
    if ($action === 'districts') {
        $stmt = $pdo->query("SELECT d.IDDIST AS id, d.NOMDIST AS label, r.NOMREG AS region FROM district d LEFT JOIN region r ON r.IDREG=d.IDREG ORDER BY r.NOMREG ASC, d.NOMDIST ASC");
        sendResponse(['districts' => $stmt->fetchAll()], "Districts récupérés.");
    }

    // ── liste régions ─────────────────────────────────────────────────────────
    if ($action === 'regions') {
        $stmt = $pdo->query("SELECT IDREG AS id, NOMREG AS label FROM region ORDER BY NOMREG ASC");
        sendResponse(['regions' => $stmt->fetchAll()], "Régions récupérées.");
    }

    // ── détail d'un centre (?id=X) ────────────────────────────────────────────
    if ($id > 0) {
        $stmt = $pdo->prepare("
            SELECT
                c.IDCENTR                       AS id,
                c.NOMCENTR                      AS nom,
                COALESCE(c.RESPONSABLE,'')      AS responsable,
                COALESCE(c.CONTACT,'')          AS contact,
                COALESCE(c.LAT,'0')             AS lat,
                COALESCE(c.LON,'0')             AS lon,
                c.NATURECENTRE_ID               AS nature_id,
                c.REABONNEMENT_SMS              AS reabonnement_sms,
                c.IDDIST                        AS id_district,
                COALESCE(d.NOMDIST,'')          AS district,
                COALESCE(d.LAT,'0')             AS district_lat,
                COALESCE(d.LON,'0')             AS district_lon,
                COALESCE(r.IDREG,0)             AS id_region,
                COALESCE(r.NOMREG,'')           AS region,
                COALESCE(r.LAT,'0')             AS region_lat,
                COALESCE(r.LON,'0')             AS region_lon,
                COALESCE(com.ID,0)              AS id_commune,
                COALESCE(com.COMMUNE,'')        AS commune,
                COALESCE(com.LAT,'0')           AS commune_lat,
                COALESCE(com.LON,'0')           AS commune_lon,
                COALESCE(vi.ID,0)               AS id_ville,
                COALESCE(vi.VILLE,'')           AS ville,
                COALESCE(vi.LAT,'0')            AS ville_lat,
                COALESCE(vi.LON,'0')            AS ville_lon,
                COALESCE(vi.IDREG,0)            AS id_region_ville
            FROM centre c
            LEFT JOIN district d   ON d.IDDIST  = c.IDDIST
            LEFT JOIN region   r   ON r.IDREG   = d.IDREG
            LEFT JOIN commune  com ON com.ID     = c.IDCOMMUNE
            LEFT JOIN ville    vi  ON vi.ID      = com.IDVILLE
            WHERE c.IDCENTR = :id
        ");
        $stmt->execute([':id' => $id]);
        $centre = $stmt->fetch();

        if (!$centre) sendResponse(null, "Centre introuvable.", 404);

        $centre['id']               = (int)$centre['id'];
        $centre['id_district']      = (int)$centre['id_district'];
        $centre['id_region']        = (int)$centre['id_region'];
        $centre['id_commune']       = (int)$centre['id_commune'];
        $centre['id_ville']         = (int)$centre['id_ville'];
        $centre['id_region_ville']  = (int)$centre['id_region_ville'];
        $centre['nature_id']        = (int)$centre['nature_id'];
        $centre['nature_label']     = natureLabel($centre['nature_id']);
        $centre['reabonnement_sms'] = (int)$centre['reabonnement_sms'];
        $centre['has_gps']          = (
            $centre['lat'] !== '0' && $centre['lat'] !== '' &&
            $centre['lon'] !== '0' && $centre['lon'] !== ''
        );

        $centre['id_quartier']  = 0;
        $centre['quartier']     = '';
        $centre['quartier_lat'] = '0';
        $centre['quartier_lon'] = '0';
        if ($centre['id_commune'] > 0) {
            $sqt = $pdo->prepare("SELECT ID, QUARTIER, COALESCE(LAT,'0') AS LAT, COALESCE(LON,'0') AS LON FROM quartier WHERE IDCOMMUNE = :cid LIMIT 1");
            $sqt->execute([':cid' => $centre['id_commune']]);
            $qrow = $sqt->fetch();
            if ($qrow) {
                $centre['id_quartier']  = (int)$qrow['ID'];
                $centre['quartier']     = $qrow['QUARTIER'];
                $centre['quartier_lat'] = $qrow['LAT'];
                $centre['quartier_lon'] = $qrow['LON'];
            }
        }

        $stmtEnt = $pdo->prepare("
            SELECT
                ae.id           AS affectation_id,
                ae.DATECREATION AS date_affectation,
                u.id            AS id_entreprise,
                u.nom_ese       AS nom_entreprise,
                u.login,
                u.role
            FROM affectation_entreprise ae
            INNER JOIN user_entreprise u ON u.id = ae.id_user
            WHERE ae.id_centre = :id AND ae.statut = 1
            ORDER BY u.nom_ese ASC
        ");
        $stmtEnt->execute([':id' => $id]);
        $centre['entreprises']    = $stmtEnt->fetchAll();
        $centre['nb_entreprises'] = count($centre['entreprises']);

        sendResponse($centre, "Détail récupéré.");
    }

    // ── liste paginée ─────────────────────────────────────────────────────────
    $search   = strGet('search');
    $district = intGet('district');
    $region   = intGet('region');
    $nature   = intGet('nature');
    $limit    = min(intGet('limit', 15), 100);
    $offset   = intGet('offset', 0);

    $where  = ['1=1'];
    $params = [];

    if ($search !== '') {
        $where[]       = "(c.NOMCENTR LIKE :s1 OR c.RESPONSABLE LIKE :s2 OR c.CONTACT LIKE :s3 OR d.NOMDIST LIKE :s4 OR r.NOMREG LIKE :s5)";
        $params[':s1'] = '%' . $search . '%';
        $params[':s2'] = '%' . $search . '%';
        $params[':s3'] = '%' . $search . '%';
        $params[':s4'] = '%' . $search . '%';
        $params[':s5'] = '%' . $search . '%';
    }
    if ($district > 0) { $where[] = "c.IDDIST = :district";        $params[':district'] = $district; }
    if ($region   > 0) { $where[] = "r.IDREG  = :region";          $params[':region']   = $region;   }
    if ($nature   > 0) { $where[] = "c.NATURECENTRE_ID = :nature";  $params[':nature']   = $nature;   }

    $whereSQL  = implode(' AND ', $where);

    $stmtCount = $pdo->prepare("SELECT COUNT(*) FROM centre c LEFT JOIN district d ON d.IDDIST=c.IDDIST LEFT JOIN region r ON r.IDREG=d.IDREG WHERE $whereSQL");
    $stmtCount->execute($params);
    $total = (int)$stmtCount->fetchColumn();

    $stmt = $pdo->prepare("
        SELECT
            c.IDCENTR                    AS id,
            c.NOMCENTR                   AS nom,
            COALESCE(c.RESPONSABLE,'')   AS responsable,
            COALESCE(c.CONTACT,'')       AS contact,
            COALESCE(c.LAT,'0')          AS lat,
            COALESCE(c.LON,'0')          AS lon,
            c.NATURECENTRE_ID            AS nature_id,
            c.REABONNEMENT_SMS           AS reabonnement_sms,
            c.IDDIST                     AS id_district,
            COALESCE(d.NOMDIST,'—')      AS district,
            COALESCE(r.NOMREG,'—')       AS region,
            COALESCE(r.IDREG,0)          AS id_region,
            COUNT(ae.id)                 AS nb_entreprises
        FROM centre c
        LEFT JOIN district d ON d.IDDIST = c.IDDIST
        LEFT JOIN region   r ON r.IDREG  = d.IDREG
        LEFT JOIN affectation_entreprise ae ON ae.id_centre = c.IDCENTR AND ae.statut = 1
        WHERE $whereSQL
        GROUP BY c.IDCENTR
        ORDER BY r.NOMREG ASC, d.NOMDIST ASC, c.NOMCENTR ASC
        LIMIT :limit OFFSET :offset
    ");

    foreach ($params as $k => $v) $stmt->bindValue($k, $v);
    $stmt->bindValue(':limit',  $limit,  PDO::PARAM_INT);
    $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
    $stmt->execute();

    $centres = $stmt->fetchAll();
    foreach ($centres as &$row) {
        $row['nature_label']     = natureLabel((int)$row['nature_id']);
        $row['nb_entreprises']   = (int)$row['nb_entreprises'];
        $row['reabonnement_sms'] = (int)$row['reabonnement_sms'];
        $row['id_region']        = (int)$row['id_region'];
        $row['has_gps']          = (
            $row['lat'] !== '0' && $row['lat'] !== '' &&
            $row['lon'] !== '0' && $row['lon'] !== ''
        );
    }
    unset($row);

    sendResponse([
        'centres'    => $centres,
        'pagination' => [
            'total'  => $total,
            'limit'  => $limit,
            'offset' => $offset,
            'pages'  => (int)ceil($total / max($limit, 1))
        ]
    ], "Liste récupérée.");
}

// ═══════════════════════════════════════════════════════════════════════════════
// POST — Créer un centre
// ═══════════════════════════════════════════════════════════════════════════════
if ($method === 'POST') {
    $data = getBody();

    $nom = clean($data['nom'] ?? '');
    if (strlen($nom) < 2) sendResponse(null, "Le nom du centre est obligatoire (min. 2 caractères).", 422);

    $id_district = isset($data['id_district']) ? (int)$data['id_district'] : 0;
    if ($id_district <= 0) sendResponse(null, "Le district est obligatoire.", 422);

    $chkDist = $pdo->prepare("SELECT IDDIST FROM district WHERE IDDIST=:id");
    $chkDist->execute([':id' => $id_district]);
    if (!$chkDist->fetch()) sendResponse(null, "District introuvable (ID: $id_district).", 404);

    $responsable      = clean($data['responsable']      ?? '');
    $contact          = clean($data['contact']          ?? '');
    $lat              = clean($data['lat']              ?? '0');
    $lon              = clean($data['lon']              ?? '0');
    $nature_id        = isset($data['nature_id']) && in_array((int)$data['nature_id'], [1,2,3,4]) ? (int)$data['nature_id'] : 1;
    $reabonnement_sms = isset($data['reabonnement_sms']) ? (int)(bool)$data['reabonnement_sms'] : 0;
    $id_commune       = isset($data['id_commune']) ? (int)$data['id_commune'] : $id_district;

    $stmt = $pdo->prepare("INSERT INTO centre (IDDIST,NOMCENTR,RESPONSABLE,CONTACT,LAT,LON,NATURECENTRE_ID,IDCOMMUNE,REABONNEMENT_SMS) VALUES (:dist,:nom,:resp,:contact,:lat,:lon,:nature,:commune,:reabo)");
    $stmt->execute([
        ':dist'    => $id_district,
        ':nom'     => $nom,
        ':resp'    => $responsable,
        ':contact' => $contact,
        ':lat'     => $lat,
        ':lon'     => $lon,
        ':nature'  => $nature_id,
        ':commune' => $id_commune,
        ':reabo'   => $reabonnement_sms
    ]);

    sendResponse(['id' => (int)$pdo->lastInsertId()], "Centre «$nom» créé avec succès.", 201);
}

// ═══════════════════════════════════════════════════════════════════════════════
// PUT ?id=X — Modifier un centre
// ═══════════════════════════════════════════════════════════════════════════════
if ($method === 'PUT') {
    $id = intGet('id');
    if ($id <= 0) sendResponse(null, "ID requis (?id=X).", 400);

    $chk = $pdo->prepare("SELECT IDCENTR FROM centre WHERE IDCENTR=:id");
    $chk->execute([':id' => $id]);
    if (!$chk->fetch()) sendResponse(null, "Centre introuvable.", 404);

    $data   = getBody();
    $fields = [];
    $params = [':id' => $id];

    if (isset($data['nom'])) {
        $v = clean($data['nom']);
        if (strlen($v) < 2) sendResponse(null, "Nom trop court.", 422);
        $fields[] = "NOMCENTR=:nom";
        $params[':nom'] = $v;
    }
    if (isset($data['id_district'])) {
        $dist = (int)$data['id_district'];
        if ($dist > 0) {
            $chkD = $pdo->prepare("SELECT IDDIST FROM district WHERE IDDIST=:id");
            $chkD->execute([':id' => $dist]);
            if (!$chkD->fetch()) sendResponse(null, "District introuvable.", 404);
            $fields[] = "IDDIST=:dist";
            $params[':dist'] = $dist;
        }
    }
    if (isset($data['responsable']))  { $fields[] = "RESPONSABLE=:resp";    $params[':resp']    = clean($data['responsable']); }
    if (isset($data['contact']))      { $fields[] = "CONTACT=:contact";     $params[':contact'] = clean($data['contact']); }
    if (isset($data['lat']))          { $fields[] = "LAT=:lat";             $params[':lat']     = clean($data['lat']); }
    if (isset($data['lon']))          { $fields[] = "LON=:lon";             $params[':lon']     = clean($data['lon']); }
    if (isset($data['nature_id']) && in_array((int)$data['nature_id'], [1,2,3,4])) {
        $fields[] = "NATURECENTRE_ID=:nature";
        $params[':nature'] = (int)$data['nature_id'];
    }
    if (isset($data['reabonnement_sms'])) {
        $fields[] = "REABONNEMENT_SMS=:reabo";
        $params[':reabo'] = (int)(bool)$data['reabonnement_sms'];
    }

    if (empty($fields)) sendResponse(null, "Aucun champ à mettre à jour.", 422);

    $stmt = $pdo->prepare("UPDATE centre SET " . implode(', ', $fields) . " WHERE IDCENTR=:id");
    $stmt->execute($params);
    sendResponse(['id' => $id], "Centre mis à jour.");
}

// ═══════════════════════════════════════════════════════════════════════════════
// DELETE ?id=X — Supprimer un centre
// ═══════════════════════════════════════════════════════════════════════════════
if ($method === 'DELETE') {
    $id = intGet('id');
    if ($id <= 0) sendResponse(null, "ID requis (?id=X).", 400);

    $chk = $pdo->prepare("SELECT NOMCENTR FROM centre WHERE IDCENTR=:id");
    $chk->execute([':id' => $id]);
    $existing = $chk->fetch();
    if (!$existing) sendResponse(null, "Centre introuvable.", 404);

    $pdo->prepare("DELETE FROM affectation_entreprise WHERE id_centre=:id")->execute([':id' => $id]);
    $pdo->prepare("DELETE FROM centre WHERE IDCENTR=:id")->execute([':id' => $id]);

    sendResponse(['id' => $id], "Centre «{$existing['NOMCENTR']}» supprimé.");
}

sendResponse(null, "Méthode non autorisée.", 405);