<?php
// ══════════════════════════════════════════════════════════════════
// backend/api/middleware/auth.php
// Middleware central : CORS, JWT, helpers JSON
// ══════════════════════════════════════════════════════════════════

require_once __DIR__ . '/../../config/database.php';

// ── 1. Headers CORS ────────────────────────────────────────────────
$allowedOrigins = [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:5175',
    'http://localhost:5176',
    'http://localhost:3000',
];

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, $allowedOrigins)) {
    header("Access-Control-Allow-Origin: $origin");
} else {
    header("Access-Control-Allow-Origin: *");
}

header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Max-Age: 3600");
header("Content-Type: application/json; charset=UTF-8");

// Répondre immédiatement aux preflight OPTIONS
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// ── 2. Capture des erreurs PHP → JSON ─────────────────────────────
set_error_handler(function($errno, $errstr, $errfile, $errline){
    http_response_code(500);

    echo json_encode([
        "success"=>false,
        "message"=>"Server error [$errno] $errstr",
        "file"=>$errfile,
        "line"=>$errline
    ]);

    exit;
});

set_exception_handler(function (Throwable $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
    exit();
});

// ── 3. Helpers JWT (implémentation légère sans dépendance externe) ──

function base64url_encode(string $data): string {
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64url_decode(string $data): string {
    return base64_decode(strtr($data, '-_', '+/') . str_repeat('=', 3 - (3 + strlen($data)) % 4));
}

function generateJWT(array $payload): string {
    $header  = base64url_encode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
    $payload['iat'] = time();
    $payload['exp'] = time() + JWT_EXPIRY;
    $body    = base64url_encode(json_encode($payload));
    $sig     = base64url_encode(hash_hmac('sha256', "$header.$body", JWT_SECRET, true));
    return "$header.$body.$sig";
}

function verifyJWT(string $token): ?array {
    $parts = explode('.', $token);
    if (count($parts) !== 3) return null;
    [$header, $body, $sig] = $parts;
    $expected = base64url_encode(hash_hmac('sha256', "$header.$body", JWT_SECRET, true));
    if (!hash_equals($expected, $sig)) return null;
    $payload = json_decode(base64url_decode($body), true);
    if (!$payload || $payload['exp'] < time()) return null;
    return $payload;
}

function getTokenFromHeader(): ?string {
    $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (preg_match('/^Bearer\s+(.+)$/i', $auth, $m)) {
        return trim($m[1]);
    }
    return null;
}

/**
 * Vérifie le JWT et retourne le payload.
 * Arrête l'exécution avec 401 si invalide.
 */
function requireAuth(): array {
    $token = getTokenFromHeader();
    if (!$token) {
        sendError('Token manquant. Veuillez vous connecter.', 401);
    }
    $payload = verifyJWT($token);
    if (!$payload) {
        sendError('Token invalide ou expiré. Veuillez vous reconnecter.', 401);
    }
    return $payload;
}

// ── 4. Helpers réponses JSON ───────────────────────────────────────

function sendSuccess($data, string $message = 'Succès.', int $code = 200): never {
    http_response_code($code);
    echo json_encode([
        'success' => true,
        'message' => $message,
        'data'    => $data,
    ], JSON_UNESCAPED_UNICODE);
    exit();
}

function sendError(string $message, int $code = 400): never {
    http_response_code($code);
    echo json_encode([
        'success' => false,
        'message' => $message,
        'data'    => null,
    ], JSON_UNESCAPED_UNICODE);
    exit();
}

// ── 5. Helpers requête ─────────────────────────────────────────────

function getRequestBody(): array {
    $raw = file_get_contents('php://input');
    if (empty($raw)) return [];
    $data = json_decode($raw, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        sendError('Corps de la requête JSON invalide.', 400);
    }
    return $data ?? [];
}

function requireFields(array $data, array $fields): void {
    foreach ($fields as $field) {
        if (!isset($data[$field]) || (is_string($data[$field]) && trim($data[$field]) === '')) {
            sendError("Le champ '$field' est obligatoire.", 422);
        }
    }
}

function sanitize(string $value): string {
    return htmlspecialchars(strip_tags(trim($value)), ENT_QUOTES, 'UTF-8');
}

function intParam(string $key, int $default = 0): int {
    return isset($_GET[$key]) ? max(0, (int)$_GET[$key]) : $default;
}

function strParam(string $key, string $default = ''): string {
    return isset($_GET[$key]) ? trim($_GET[$key]) : $default;
}