<?php
// ══════════════════════════════════════════════════════════════════
// backend/api/auth/auth.php
// Authentification : login / logout / me
// POST /auth/auth.php          → login
// GET  /auth/auth.php          → me (infos utilisateur connecté)
// DELETE /auth/auth.php        → logout (côté client surtout)
// ══════════════════════════════════════════════════════════════════

require_once __DIR__ . '/../../api/middleware/auth.php';

$pdo    = getDBConnection();
$method = $_SERVER['REQUEST_METHOD'];

// ── GET : Vérifier token + retourner infos utilisateur ────────────
if ($method === 'GET') {
    $auth = requireAuth();

    $stmt = $pdo->prepare("
        SELECT id, nom_ese, login, role, statut, DATECREATION, DATEACTIVATION
        FROM user_entreprise
        WHERE id = :id AND statut = 1
    ");
    $stmt->execute([':id' => $auth['id']]);
    $user = $stmt->fetch();

    if (!$user) {
        sendError('Utilisateur introuvable ou inactif.', 404);
    }

    sendSuccess([
        'id'             => (int)$user['id'],
        'nom_ese'        => $user['nom_ese'],
        'login'          => $user['login'],
        'role'           => $user['role'],
        'statut'         => (int)$user['statut'],
        'DATECREATION'   => $user['DATECREATION'],
        'DATEACTIVATION' => $user['DATEACTIVATION'],
    ], 'Utilisateur authentifié.');
}

// ── POST : Login ───────────────────────────────────────────────────
if ($method === 'POST') {
    $data = getRequestBody();
    requireFields($data, ['login', 'password']);

    $login    = sanitize($data['login']);
    $password = md5(trim($data['password'])); // Hash MD5 comme en base

    // Vérifier les identifiants
    $stmt = $pdo->prepare("
        SELECT id, nom_ese, login, role, statut, DATECREATION, DATEACTIVATION
        FROM user_entreprise
        WHERE login = :login AND password = :password
        LIMIT 1
    ");
    $stmt->execute([':login' => $login, ':password' => $password]);
    $user = $stmt->fetch();

    if (!$user) {
        sendError('Login ou mot de passe incorrect.', 401);
    }

    if ((int)$user['statut'] !== 1) {
        sendError('Votre compte est désactivé. Contactez l\'administrateur.', 403);
    }

    // Générer le JWT
    $token = generateJWT([
        'id'    => (int)$user['id'],
        'login' => $user['login'],
        'role'  => $user['role'],
    ]);

    sendSuccess([
        'token' => $token,
        'user'  => [
            'id'             => (int)$user['id'],
            'nom_ese'        => $user['nom_ese'],
            'login'          => $user['login'],
            'role'           => $user['role'],
            'statut'         => (int)$user['statut'],
            'DATECREATION'   => $user['DATECREATION'],
            'DATEACTIVATION' => $user['DATEACTIVATION'],
        ],
    ], 'Connexion réussie.');
}

// ── DELETE : Logout (invalidation côté client) ────────────────────
if ($method === 'DELETE') {
    // JWT est stateless : le logout se fait en supprimant le token côté client.
    // Ici on vérifie juste que le token est valide avant de confirmer.
    requireAuth();
    sendSuccess(null, 'Déconnexion effectuée. Supprimez le token côté client.');
}

sendError('Méthode non autorisée.', 405);