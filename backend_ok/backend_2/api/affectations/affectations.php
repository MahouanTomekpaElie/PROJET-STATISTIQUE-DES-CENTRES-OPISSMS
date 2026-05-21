<?php
// ══════════════════════════════════════════════════════════════════
// backend/api/affectations/affectations.php
// Gestion des affectations centres ↔ entreprises
// + hiérarchie géographique (centres disponibles, districts, régions)
//
// GET ?type=centres_disponibles&id_user=X&search=  → centres non affectés
// GET ?type=centres_affectes&id_user=X             → centres affectés
// GET ?type=centres&search=                        → tous les centres
// GET ?type=districts                              → liste districts
// GET ?type=regions                                → liste régions
// POST ?action=affecter                            → affecter centres
// DELETE ?action=desaffecter&id_user=&id_centre=   → désaffecter
// ══════════════════════════════════════════════════════════════════

require_once __DIR__ . '/../../api/middleware/auth.php';

$authUser = requireAuth();
$pdo      = getDBConnection();
$method   = $_SERVER['REQUEST_METHOD'];
$type     = strParam('type');
$action   = strParam('action');

// ═══════════════════════════════════════════════════════════════════
// GET
// ═══════════════════════════════════════════════════════════════════
if ($method === 'GET') {

    // ── Centres disponibles pour une entreprise ────────────────────
    if ($type === 'centres_disponibles') {
        $id_user = intParam('id_user');
        if ($id_user <= 0) sendError('id_user requis.', 400);

        $search = strParam('search');
        $params = [':id_user' => $id_user];
        $whereName = '';
        if ($search !== '') {
            $whereName         = "AND c.NOMCENTR LIKE :search";
            $params[':search'] = '%' . $search . '%';
        }

        // Centres NON encore affectés (ou désactivés) à cet utilisateur
        $stmt = $pdo->prepare("
            SELECT
                c.IDCENTR AS id,
                c.NOMCENTR AS label,
                d.NOMDIST AS district,
                r.NOMREG  AS region
            FROM centre c
            INNER JOIN district d ON d.IDDIST = c.IDDIST
            INNER JOIN region   r ON r.IDREG  = d.IDREG
            WHERE c.IDCENTR NOT IN (
                SELECT id_centre FROM affectation_entreprise
                WHERE id_user = :id_user AND statut = 1
            )
            $whereName
            ORDER BY c.NOMCENTR ASC
            LIMIT 200
        ");
        $stmt->execute($params);
        sendSuccess(['centres' => $stmt->fetchAll()], 'Centres disponibles.');
    }

    // ── Centres déjà affectés à une entreprise ─────────────────────
    if ($type === 'centres_affectes') {
        $id_user = intParam('id_user');
        if ($id_user <= 0) sendError('id_user requis.', 400);

        $stmt = $pdo->prepare("
            SELECT
                ae.id             AS affectation_id,
                ae.id_centre,
                ae.statut         AS affectation_statut,
                ae.DATECREATION   AS date_affectation,
                c.NOMCENTR        AS nom_centre,
                c.RESPONSABLE,
                c.CONTACT,
                d.NOMDIST         AS district,
                r.NOMREG          AS region
            FROM affectation_entreprise ae
            INNER JOIN centre  c ON c.IDCENTR = ae.id_centre
            INNER JOIN district d ON d.IDDIST  = c.IDDIST
            INNER JOIN region   r ON r.IDREG   = d.IDREG
            WHERE ae.id_user = :id_user AND ae.statut = 1
            ORDER BY c.NOMCENTR ASC
        ");
        $stmt->execute([':id_user' => $id_user]);
        sendSuccess(['centres' => $stmt->fetchAll()], 'Centres affectés.');
    }

    // ── Tous les centres (avec recherche) ──────────────────────────
    if ($type === 'centres') {
        $search = strParam('search');
        $params = [];
        $where  = '1=1';
        if ($search !== '') {
            $where            = "c.NOMCENTR LIKE :search OR d.NOMDIST LIKE :search OR r.NOMREG LIKE :search";
            $params[':search'] = '%' . $search . '%';
        }

        $stmt = $pdo->prepare("
            SELECT
                c.IDCENTR AS id,
                c.NOMCENTR AS label,
                c.RESPONSABLE,
                c.CONTACT,
                d.NOMDIST AS district,
                r.NOMREG  AS region
            FROM centre c
            INNER JOIN district d ON d.IDDIST = c.IDDIST
            INNER JOIN region   r ON r.IDREG  = d.IDREG
            WHERE $where
            ORDER BY c.NOMCENTR ASC
            LIMIT 200
        ");
        $stmt->execute($params);
        sendSuccess(['centres' => $stmt->fetchAll()], 'Liste des centres.');
    }

    // ── Liste des districts ────────────────────────────────────────
    if ($type === 'districts') {
        $stmt = $pdo->query("
            SELECT d.IDDIST AS id, d.NOMDIST AS label, r.NOMREG AS region
            FROM district d
            INNER JOIN region r ON r.IDREG = d.IDREG
            ORDER BY d.NOMDIST ASC
        ");
        sendSuccess(['districts' => $stmt->fetchAll()], 'Liste des districts.');
    }

    // ── Liste des régions ──────────────────────────────────────────
    if ($type === 'regions') {
        $stmt = $pdo->query("
            SELECT IDREG AS id, NOMREG AS label
            FROM region
            ORDER BY NOMREG ASC
        ");
        sendSuccess(['regions' => $stmt->fetchAll()], 'Liste des régions.');
    }

    sendError("Type '$type' non reconnu. Valeurs : centres_disponibles, centres_affectes, centres, districts, regions.", 400);
}

// ═══════════════════════════════════════════════════════════════════
// POST — Affecter des centres
// ═══════════════════════════════════════════════════════════════════
if ($method === 'POST' && $action === 'affecter') {
    $data = getRequestBody();
    requireFields($data, ['id_user', 'centres']);

    $id_user = (int)$data['id_user'];
    $centres = $data['centres'];

    if (!is_array($centres) || empty($centres)) {
        sendError('La liste des centres ne peut pas être vide.', 422);
    }

    $check = $pdo->prepare("SELECT id FROM user_entreprise WHERE id = :id");
    $check->execute([':id' => $id_user]);
    if (!$check->fetch()) sendError('Entreprise introuvable.', 404);

    $stmtCheck      = $pdo->prepare("SELECT id, statut FROM affectation_entreprise WHERE id_user = :u AND id_centre = :c");
    $stmtInsert     = $pdo->prepare("INSERT INTO affectation_entreprise (id_user, id_opperat_saisie, id_centre, statut) VALUES (:u, 0, :c, 1)");
    $stmtReactivate = $pdo->prepare("UPDATE affectation_entreprise SET statut = 1 WHERE id_user = :u AND id_centre = :c");

    $affectes = $reactives = 0;

    foreach ($centres as $id_centre) {
        $id_centre = (int)$id_centre;
        if ($id_centre <= 0) continue;
        $stmtCheck->execute([':u' => $id_user, ':c' => $id_centre]);
        $existing = $stmtCheck->fetch();
        if ($existing) {
            if ((int)$existing['statut'] !== 1) {
                $stmtReactivate->execute([':u' => $id_user, ':c' => $id_centre]);
                $reactives++;
            }
        } else {
            $stmtInsert->execute([':u' => $id_user, ':c' => $id_centre]);
            $affectes++;
        }
    }

    sendSuccess(
        ['affectes' => $affectes, 'reactives' => $reactives],
        "$affectes centre(s) affecté(s), $reactives réactivé(s).",
        201
    );
}

// ═══════════════════════════════════════════════════════════════════
// DELETE — Désaffecter un centre
// ═══════════════════════════════════════════════════════════════════
if ($method === 'DELETE' && $action === 'desaffecter') {
    $id_user   = intParam('id_user');
    $id_centre = intParam('id_centre');

    if ($id_user <= 0 || $id_centre <= 0) {
        sendError('id_user et id_centre sont requis.', 400);
    }

    $stmt = $pdo->prepare("
        UPDATE affectation_entreprise SET statut = 0
        WHERE id_user = :u AND id_centre = :c
    ");
    $stmt->execute([':u' => $id_user, ':c' => $id_centre]);

    if ($stmt->rowCount() === 0) sendError('Affectation introuvable.', 404);
    sendSuccess(null, 'Centre désaffecté avec succès.');
}

if ($method === 'GET' && $action === 'stats') {
    // Exemple simple : compter les affectations actives
    $stmt = $pdo->query("SELECT COUNT(*) AS total FROM affectation_entreprise WHERE statut = 1");
    $result = $stmt->fetch();

    sendSuccess(
        ['total_affectations' => (int)$result['total']],
        'Statistiques des affectations.'
    );
}


sendError('Méthode ou action non autorisée.', 405);