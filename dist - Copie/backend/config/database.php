<?php
// ══════════════════════════════════════════════════════════════════
// /web/gcentre/affectationcentre/backend/config/database.php
// ══════════════════════════════════════════════════════════════════

// Chemin absolu vers le fichier de paramètres hors /web/
// Structure serveur :
//   /var/www/clients/client1/web4/private/param_connexion_db_esante.php
//   /var/www/clients/client1/web4/web/gcentre/affectationcentre/backend/config/database.php
//
// Depuis __DIR__ (config/) on remonte 5 niveaux pour atteindre web4/
//   config/ → backend/ → affectationcentre/ → gcentre/ → web/ → web4/
//   puis on descend dans private/

$param_file = __DIR__ . '/../../../../../private/param_connexion_db_esante.php';

if (!file_exists($param_file)) {
    http_response_code(500);
    header('Content-Type: application/json; charset=UTF-8');
    echo json_encode([
        'success' => false,
        'message' => 'Fichier de configuration introuvable. Vérifiez le chemin : ' . realpath(__DIR__ . '/../../../../..') . '/private/'
    ]);
    exit();
}

require_once $param_file;

// Clé secrète JWT
define('JWT_SECRET', 'c1dbops_secret_key_change_me_in_production_2026');
define('JWT_EXPIRY', 3600 * 8); // 8 heures

/**
 * Retourne une connexion PDO singleton
 */
function getDBConnection(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=%s',
            DB_HOST, DB_PORT, DB_NAME, DB_CHARSET
        );
        try {
            $pdo = new PDO($dsn, DB_USER, DB_PASS, [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]);
        } catch (PDOException $e) {
            http_response_code(500);
            header('Content-Type: application/json; charset=UTF-8');
            echo json_encode([
                'success' => false,
                'message' => 'Erreur de connexion à la base de données.'
            ]);
            exit();
        }
    }
    return $pdo;
}