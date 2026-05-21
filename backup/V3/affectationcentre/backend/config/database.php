<?php
// ══════════════════════════════════════════════════════════════════
// backend/config/database.php
// Configuration et connexion PDO à la base c1dbops :
// ══════════════════════════════════════════════════════════════════

define('DB_HOST',    'localhost');
define('DB_PORT',    '3306');
define('DB_NAME',    'c1dbops');
define('DB_USER',    'c0dbops');       // ← à modifier selon votre config
define('DB_PASS',    'DTPdZi8vN}3}n1M!');           // ← à modifier selon votre config
define('DB_CHARSET', 'utf8mb4');

// Clé secrète JWT — changez cette valeur en production !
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
            echo json_encode(['success' => false, 'message' => 'Erreur de connexion à la base de données.']);
            exit();
        }
    }
    return $pdo;
}