<?php
// ═══════════════════════════════════════════════════════════════════════════════
// backend/api/entreprises/entreprises.php
// CRUD complet sur user_entreprise + gestion des affectations de centres
// Version SANS authentification JWT — sécurité par validation et sanitisation
//
// GET    ?limit=&offset=&search=&role=&statut=   → liste paginée + total
// GET    ?id=X                                   → détail + centres affectés
// POST                                           → créer une entreprise
// POST   ?action=affecter                        → affecter des centres
// POST   ?action=desaffecter                     → désaffecter un centre
// PUT    ?id=X                                   → modifier une entreprise
// DELETE ?id=X                                   → supprimer (+ affectations)
// ═══════════════════════════════════════════════════════════════════════════════
ini_set('display_errors', 1);
error_reporting(E_ALL);
// ── 1. Headers ────────────────────────────────────────────────────────────────
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, X-Requested-With");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// ── 2. Capture erreurs PHP → JSON ─────────────────────────────────────────────
set_error_handler(function (int $errno, string $errstr) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => "Erreur serveur [$errno]: $errstr", 'data' => null]);
    exit;
});
set_exception_handler(function (Throwable $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => $e->getMessage(), 'data' => null]);
    exit;
});

// ── 3. Connexion DB ───────────────────────────────────────────────────────────
require_once __DIR__ . '/../../config/database.php';
$pdo    = getDBConnection();
$method = $_SERVER['REQUEST_METHOD'];

// ── 4. Helpers ────────────────────────────────────────────────────────────────

/** Envoie une réponse JSON standardisée et arrête l'exécution */
function sendResponse($data, string $message = '', int $code = 200): never {
    http_response_code($code);
    echo json_encode([
        'success' => $code < 400,
        'message' => $message,
        'data'    => $data,
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

/** Lit et décode le body JSON de la requête */
function getBody(): array {
    $raw = file_get_contents('php://input');
    if (empty($raw)) return [];
    $data = json_decode($raw, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        sendResponse(null, 'Body JSON invalide.', 400);
    }
    return $data ?? [];
}

/** Sanitise une chaîne de caractères */
function clean(string $value): string {
    return htmlspecialchars(strip_tags(trim($value)), ENT_QUOTES, 'UTF-8');
}

/** Récupère un entier depuis $_GET */
function intGet(string $key, int $default = 0): int {
    return isset($_GET[$key]) ? max(0, (int)$_GET[$key]) : $default;
}

/** Récupère une chaîne depuis $_GET */
function strGet(string $key, string $default = ''): string {
    return isset($_GET[$key]) ? trim($_GET[$key]) : $default;
}

// ═══════════════════════════════════════════════════════════════════════════════
// GET
// ═══════════════════════════════════════════════════════════════════════════════
if ($method === 'GET') {

    $id = intGet('id');

    // ── GET détail d'une entreprise (?id=X) ───────────────────────────────────
    if ($id > 0) {
        $stmt = $pdo->prepare("
            SELECT id, nom_ese, login, role, statut, DATECREATION, DATEACTIVATION
            FROM user_entreprise
            WHERE id = :id
        ");
        $stmt->execute([':id' => $id]);
        $entreprise = $stmt->fetch();

        if (!$entreprise) {
            sendResponse(null, "Entreprise introuvable.", 404);
        }

        // ─────────────────────────────────────────────────────────────────────
        // FIX : LEFT JOIN au lieu de INNER JOIN pour ne jamais perdre de lignes.
        // Avec INNER JOIN, un centre sans district/région valide était silencieusement
        // exclu, causant un écart entre nb_centres (COUNT) et centres_affectes (array).
        // COALESCE assure que district/région valent '—' si non renseignés.
        // ─────────────────────────────────────────────────────────────────────
        $stmtC = $pdo->prepare("
            SELECT
                ae.id                          AS affectation_id,
                ae.id_centre,
                ae.statut                      AS affectation_statut,
                ae.DATECREATION                AS date_affectation,
                c.NOMCENTR                     AS nom_centre,
                c.RESPONSABLE,
                c.CONTACT,
                c.NATURECENTRE_ID,
                COALESCE(d.NOMDIST, '—')       AS district,
                COALESCE(r.NOMREG,  '—')       AS region
            FROM affectation_entreprise ae
            LEFT JOIN centre   c ON c.IDCENTR = ae.id_centre
            LEFT JOIN district d ON d.IDDIST   = c.IDDIST
            LEFT JOIN region   r ON r.IDREG    = d.IDREG
            WHERE ae.id_user = :id AND ae.statut = 1
            ORDER BY c.NOMCENTR ASC
        ");
        $stmtC->execute([':id' => $id]);
        $centres = $stmtC->fetchAll();

        $entreprise['centres_affectes'] = $centres;
        $entreprise['nb_centres']       = count($centres);

        sendResponse($entreprise, "Détail récupéré.");
    }

    // ── GET tous les centres + flag deja_affecte (?action=centres_affectation&id_user=X)
    if (strGet('action') === 'centres_affectation') {
        $id_user = intGet('id_user');
        if ($id_user <= 0) sendResponse(null, "id_user requis.", 400);

        $chk = $pdo->prepare("SELECT id FROM user_entreprise WHERE id = :id");
        $chk->execute([':id' => $id_user]);
        if (!$chk->fetch()) sendResponse(null, "Entreprise introuvable.", 404);

        // Tous les centres de la table `centre` avec flag deja_affecte
        $stmt = $pdo->prepare("
            SELECT
                c.IDCENTR                                              AS id,
                c.NOMCENTR                                             AS label,
                COALESCE(d.NOMDIST, '')                                AS district,
                COALESCE(r.NOMREG, '')                                 AS region,
                CASE
                    WHEN ae.id IS NOT NULL AND ae.statut = 1
                    THEN 1 ELSE 0
                END                                                    AS deja_affecte
            FROM centre c
            LEFT JOIN district d ON d.IDDIST = c.IDDIST
            LEFT JOIN region   r ON r.IDREG  = d.IDREG
            LEFT JOIN affectation_entreprise ae
                   ON ae.id_centre = c.IDCENTR
                  AND ae.id_user   = :id_user
            ORDER BY r.NOMREG ASC, d.NOMDIST ASC, c.NOMCENTR ASC
        ");
        $stmt->execute([':id_user' => $id_user]);
        $centres = $stmt->fetchAll();

        // Convertir le flag en vrai booléen JSON
        foreach ($centres as &$row) {
            $row['deja_affecte'] = (bool)(int)$row['deja_affecte'];
        }
        unset($row);

        sendResponse(['centres' => $centres], "Centres récupérés.");
    }

    // ── GET liste paginée ─────────────────────────────────────────────────────
    $search = strGet('search');
    $role   = strGet('role');
    $statut = strGet('statut');
    $limit  = min(intGet('limit', 10), 100);   // max 100 par page
    $offset = intGet('offset', 0);

    $where  = ['1=1'];
    $params = [];

    if ($search !== '') {
        // PDO n'accepte pas le même paramètre nommé deux fois dans une requête
        // → on utilise deux paramètres distincts :search1 et :search2
        $where[]            = "(u.nom_ese LIKE :search1 OR u.login LIKE :search2)";
        $params[':search1'] = '%' . $search . '%';
        $params[':search2'] = '%' . $search . '%';
    }
    if (in_array($role, ['1', '2', '3'])) {
        $where[]         = "u.role = :role";
        $params[':role'] = $role;
    }
    if ($statut !== '' && in_array($statut, ['0', '1'])) {
        $where[]           = "u.statut = :statut";
        $params[':statut'] = (int)$statut;
    }

    $whereSQL = implode(' AND ', $where);

    // Compter le total (pour la pagination côté front)
    $stmtCount = $pdo->prepare("SELECT COUNT(*) FROM user_entreprise u WHERE $whereSQL");
    $stmtCount->execute($params);
    $total = (int)$stmtCount->fetchColumn();

    // Récupérer les données
    $stmt = $pdo->prepare("
        SELECT
            u.id,
            u.nom_ese,
            u.login,
            u.role,
            u.statut,
            u.DATECREATION,
            u.DATEACTIVATION,
            COUNT(ae.id) AS nb_centres_affectes
        FROM user_entreprise u
        LEFT JOIN affectation_entreprise ae
               ON ae.id_user = u.id AND ae.statut = 1
        WHERE $whereSQL
        GROUP BY u.id
        ORDER BY u.nom_ese ASC
        LIMIT :limit OFFSET :offset
    ");

    foreach ($params as $k => $v) {
        $stmt->bindValue($k, $v);
    }
    $stmt->bindValue(':limit',  $limit,  PDO::PARAM_INT);
    $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
    $stmt->execute();

    $entreprises = $stmt->fetchAll();

    sendResponse([
        'entreprises' => $entreprises,
        'pagination'  => [
            'total'  => $total,
            'limit'  => $limit,
            'offset' => $offset,
            'pages'  => (int)ceil($total / max($limit, 1)),
        ],
    ], "Liste récupérée.");
}

// ═══════════════════════════════════════════════════════════════════════════════
// POST
// ═══════════════════════════════════════════════════════════════════════════════
if ($method === 'POST') {

    $data   = getBody();
    $action = strGet('action');

    // ── Synchroniser les affectations (?action=sync_affectation) ─────────────
    // Reçoit la liste COMPLÈTE des id_centre cochés.
    // - Cochés et non affectés  → INSERT (1 ligne par centre) ou réactivation
    // - Décochés et actifs      → désaffectation (statut=0)
    if ($action === 'sync_affectation') {
        $id_user           = isset($data['id_user'])           ? (int)$data['id_user']           : 0;
        $id_opperat_saisie = isset($data['id_opperat_saisie']) ? (int)$data['id_opperat_saisie'] : 0;
        $centres           = $data['centres'] ?? [];   // tableau d'id_centre (peut être vide)
        $statut_v          = isset($data['statut'])            ? (int)$data['statut']            : 1;

        if ($id_user <= 0) sendResponse(null, "id_user requis.", 400);

        $chk = $pdo->prepare("SELECT id FROM user_entreprise WHERE id = :id");
        $chk->execute([':id' => $id_user]);
        if (!$chk->fetch()) sendResponse(null, "Entreprise introuvable.", 404);

        // Affectations actuellement actives pour cet utilisateur
        $stmtActifs = $pdo->prepare(
            "SELECT id_centre FROM affectation_entreprise WHERE id_user = :u AND statut > 0"
        );
        $stmtActifs->execute([':u' => $id_user]);
        $actifs  = array_map('intval', array_column($stmtActifs->fetchAll(), 'id_centre'));
        $cochees = array_map('intval', array_filter($centres, fn($v) => (int)$v > 0));

        $a_affecter    = array_diff($cochees, $actifs);  // nouveaux à insérer / réactiver
        $a_desaffecter = array_diff($actifs,  $cochees); // à passer statut = 0

        // Prépare les requêtes une seule fois
        $stmtExists = $pdo->prepare(
            "SELECT id FROM affectation_entreprise WHERE id_user = :u AND id_centre = :c LIMIT 1"
        );
        $stmtInsert = $pdo->prepare(
            "INSERT INTO affectation_entreprise
                 (id_user, id_opperat_saisie, id_centre, statut)
             VALUES (:u, :op, :c, :s)"
        );
        $stmtReact = $pdo->prepare(
            "UPDATE affectation_entreprise
             SET statut = :s, id_opperat_saisie = :op
             WHERE id_user = :u AND id_centre = :c"
        );
        $stmtDeaff = $pdo->prepare(
            "UPDATE affectation_entreprise SET statut = 0
             WHERE id_user = :u AND id_centre = :c"
        );

        $affectes = $reactives = $desaffectes = 0;

        // Affecter les nouveaux centres cochés — 1 ligne par id_centre
        foreach ($a_affecter as $id_centre) {
            $id_centre = (int)$id_centre;
            if ($id_centre <= 0) continue;

            $stmtExists->execute([':u' => $id_user, ':c' => $id_centre]);
            if ($stmtExists->fetch()) {
                // Ligne existe (statut=0) → réactiver
                $stmtReact->execute([
                    ':s'  => $statut_v,
                    ':op' => $id_opperat_saisie,
                    ':u'  => $id_user,
                    ':c'  => $id_centre,
                ]);
                $reactives++;
            } else {
                // Nouvelle affectation → INSERT
                $stmtInsert->execute([
                    ':u'  => $id_user,
                    ':op' => $id_opperat_saisie,
                    ':c'  => $id_centre,
                    ':s'  => $statut_v,
                ]);
                $affectes++;
            }
        }

        // Désaffecter les centres décochés
        foreach ($a_desaffecter as $id_centre) {
            $id_centre = (int)$id_centre;
            if ($id_centre <= 0) continue;
            $stmtDeaff->execute([':u' => $id_user, ':c' => $id_centre]);
            $desaffectes++;
        }

        sendResponse([
            'affectes'    => $affectes,
            'reactives'   => $reactives,
            'desaffectes' => $desaffectes,
        ], "{$affectes} affecté(s), {$reactives} réactivé(s), {$desaffectes} désaffecté(s).", 201);
    }

    // ── Affecter des centres (?action=affecter) ───────────────────────────────
    if ($action === 'affecter') {
        $id_user = isset($data['id_user']) ? (int)$data['id_user'] : 0;
        $centres = $data['centres'] ?? [];

        if ($id_user <= 0)                              sendResponse(null, "id_user requis.", 400);
        if (!is_array($centres) || empty($centres))     sendResponse(null, "Liste de centres vide.", 400);

        // Vérifier que l'entreprise existe
        $chk = $pdo->prepare("SELECT id FROM user_entreprise WHERE id = :id");
        $chk->execute([':id' => $id_user]);
        if (!$chk->fetch()) sendResponse(null, "Entreprise introuvable.", 404);

        $stmtCheck  = $pdo->prepare("SELECT id, statut FROM affectation_entreprise WHERE id_user = :u AND id_centre = :c");
        $stmtInsert = $pdo->prepare("INSERT INTO affectation_entreprise (id_user, id_opperat_saisie, id_centre, statut) VALUES (:u, 0, :c, 1)");
        $stmtReact  = $pdo->prepare("UPDATE affectation_entreprise SET statut = 1 WHERE id_user = :u AND id_centre = :c");

        $affectes = $reactives = 0;

        foreach ($centres as $id_centre) {
            $id_centre = (int)$id_centre;
            if ($id_centre <= 0) continue;

            $stmtCheck->execute([':u' => $id_user, ':c' => $id_centre]);
            $existing = $stmtCheck->fetch();

            if ($existing) {
                if ((int)$existing['statut'] !== 1) {
                    $stmtReact->execute([':u' => $id_user, ':c' => $id_centre]);
                    $reactives++;
                }
                // Déjà actif → ignoré silencieusement
            } else {
                $stmtInsert->execute([':u' => $id_user, ':c' => $id_centre]);
                $affectes++;
            }
        }

        sendResponse(
            ['affectes' => $affectes, 'reactives' => $reactives],
            "{$affectes} centre(s) affecté(s), {$reactives} réactivé(s).",
            201
        );
    }

    // ── Désaffecter un centre (?action=desaffecter) ───────────────────────────
    if ($action === 'desaffecter') {
        $id_user   = isset($data['id_user'])   ? (int)$data['id_user']   : 0;
        $id_centre = isset($data['id_centre']) ? (int)$data['id_centre'] : 0;

        if ($id_user <= 0 || $id_centre <= 0) {
            sendResponse(null, "id_user et id_centre requis.", 400);
        }

        $stmt = $pdo->prepare("
            UPDATE affectation_entreprise SET statut = 0
            WHERE id_user = :u AND id_centre = :c
        ");
        $stmt->execute([':u' => $id_user, ':c' => $id_centre]);

        if ($stmt->rowCount() === 0) sendResponse(null, "Affectation introuvable.", 404);
        sendResponse(null, "Centre désaffecté.");
    }

    // ── Créer une nouvelle entreprise (POST simple) ───────────────────────────
    if (empty($data['nom_ese']) || empty($data['login']) || empty($data['password'])) {
        sendResponse(null, "Champs obligatoires manquants : nom_ese, login, password.", 400);
    }

    $nom_ese  = clean($data['nom_ese']);
    $login    = clean($data['login']);
    $pwd      = trim($data['password']);
    $role     = in_array($data['role'] ?? '', ['1','2','3']) ? $data['role'] : '3';
    $statut   = isset($data['statut']) ? (int)$data['statut'] : 1;

    if (strlen($nom_ese) < 2) sendResponse(null, "nom_ese trop court (min. 2 caractères).", 422);
    if (strlen($pwd) < 6)     sendResponse(null, "Mot de passe trop court (min. 6 caractères).", 422);

    // Vérifier unicité du login
    $chk = $pdo->prepare("SELECT id FROM user_entreprise WHERE login = :login");
    $chk->execute([':login' => $login]);
    if ($chk->fetch()) sendResponse(null, "Le login « $login » est déjà utilisé.", 409);

    $stmt = $pdo->prepare("
        INSERT INTO user_entreprise (nom_ese, login, password, password_clear, role, statut, DATEACTIVATION)
        VALUES (:nom_ese, :login, :password, :password_clear, :role, :statut, NOW())
    ");
    $stmt->execute([
        ':nom_ese'        => $nom_ese,
        ':login'          => $login,
        ':password'       => md5($pwd),
        ':password_clear' => $pwd,          // conservé tel quel comme en base existante
        ':role'           => $role,
        ':statut'         => $statut,
    ]);

    sendResponse(['id' => (int)$pdo->lastInsertId()], "Entreprise créée.", 201);
}

// ═══════════════════════════════════════════════════════════════════════════════
// PUT ?id=X
// ═══════════════════════════════════════════════════════════════════════════════
if ($method === 'PUT') {

    $id = intGet('id');
    if ($id <= 0) sendResponse(null, "ID requis dans l'URL (?id=X).", 400);

    $data = getBody();

    // Vérifier existence
    $chk = $pdo->prepare("SELECT * FROM user_entreprise WHERE id = :id");
    $chk->execute([':id' => $id]);
    $existing = $chk->fetch();
    if (!$existing) sendResponse(null, "Entreprise introuvable.", 404);

    // Construire la mise à jour dynamiquement (seuls les champs fournis)
    $fields = [];
    $params = [':id' => $id];

    if (!empty($data['nom_ese'])) {
        $v = clean($data['nom_ese']);
        if (strlen($v) < 2) sendResponse(null, "nom_ese trop court.", 422);
        $fields[]           = "nom_ese = :nom_ese";
        $params[':nom_ese'] = $v;
    }
    if (!empty($data['login'])) {
        $v = clean($data['login']);
        // Unicité (exclure l'entrée courante)
        if ($v !== $existing['login']) {
            $chkL = $pdo->prepare("SELECT id FROM user_entreprise WHERE login = :login AND id != :id");
            $chkL->execute([':login' => $v, ':id' => $id]);
            if ($chkL->fetch()) sendResponse(null, "Le login « $v » est déjà utilisé.", 409);
        }
        $fields[]          = "login = :login";
        $params[':login']  = $v;
    }
    if (!empty($data['password'])) {
        $pwd = trim($data['password']);
        if (strlen($pwd) < 6) sendResponse(null, "Mot de passe trop court (min. 6 caractères).", 422);
        $fields[]                  = "password = :password";
        $fields[]                  = "password_clear = :password_clear";
        $params[':password']       = md5($pwd);
        $params[':password_clear'] = $pwd;
    }
    if (isset($data['role']) && in_array($data['role'], ['1','2','3'])) {
        $fields[]         = "role = :role";
        $params[':role']  = $data['role'];
    }
    if (isset($data['statut'])) {
        $fields[]           = "statut = :statut";
        $params[':statut']  = (int)$data['statut'];
    }

    if (empty($fields)) sendResponse(null, "Aucun champ à mettre à jour.", 422);

    $stmt = $pdo->prepare("UPDATE user_entreprise SET " . implode(', ', $fields) . " WHERE id = :id");
    $stmt->execute($params);

    sendResponse(['id' => $id], "Entreprise mise à jour.");
}

// ═══════════════════════════════════════════════════════════════════════════════
// DELETE ?id=X
// ═══════════════════════════════════════════════════════════════════════════════
if ($method === 'DELETE') {

    $id = intGet('id');
    if ($id <= 0) sendResponse(null, "ID requis dans l'URL (?id=X).", 400);

    // Vérifier existence
    $chk = $pdo->prepare("SELECT id FROM user_entreprise WHERE id = :id");
    $chk->execute([':id' => $id]);
    if (!$chk->fetch()) sendResponse(null, "Entreprise introuvable.", 404);

    // Supprimer les affectations en cascade
    $pdo->prepare("DELETE FROM affectation_entreprise WHERE id_user = :id")->execute([':id' => $id]);
    // Supprimer l'entreprise
    $pdo->prepare("DELETE FROM user_entreprise WHERE id = :id")->execute([':id' => $id]);

    sendResponse(['id' => $id], "Entreprise et ses affectations supprimées.");
}

sendResponse(null, "Méthode non autorisée.", 405);