<?php
// backend/api/centres/ajouter_centre.php
// Structure réelle des tables :
// ville    : ID, VILLE, IDREG, LAT, LON  (liée directement à region, pas district)
// commune  : ID, COMMUNE, IDVILLE, LAT, LON
// quartier : ID, QUARTIER, IDCOMMUNE, LAT, LON

header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, X-Requested-With");
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }

set_error_handler(function(int $no, string $str) {
    http_response_code(500);
    echo json_encode(['success'=>false,'message'=>"Erreur [$no]: $str",'data'=>null]); exit;
});
set_exception_handler(function(Throwable $e) {
    http_response_code(500);
    echo json_encode(['success'=>false,'message'=>$e->getMessage(),'data'=>null]); exit;
});

require_once __DIR__ . '/../../config/database.php';
$pdo    = getDBConnection();
$method = $_SERVER['REQUEST_METHOD'];

function sr(mixed $d, string $m='', int $c=200): never {
    http_response_code($c);
    echo json_encode(['success'=>$c<400,'message'=>$m,'data'=>$d], JSON_UNESCAPED_UNICODE); exit;
}
function gb(): array {
    $r = file_get_contents('php://input');
    if (empty($r)) return [];
    $d = json_decode($r, true);
    if (json_last_error() !== JSON_ERROR_NONE) sr(null,'Body JSON invalide.',400);
    return $d ?? [];
}
function ig(string $k, int $d=0): int  { return isset($_GET[$k]) ? max(0,(int)$_GET[$k]) : $d; }
function sg(string $k, string $d=''): string { return isset($_GET[$k]) ? trim($_GET[$k]) : $d; }
function cl(string $v): string { return htmlspecialchars(strip_tags(trim($v)),ENT_QUOTES,'UTF-8'); }
function gps(string $v): string { $v=trim($v); return (is_numeric($v)&&$v!='0') ? $v : '0'; }

// =============================================================================
// GET — lecture des entités géographiques
// =============================================================================
if ($method === 'GET') {
    $action = sg('action');

    // Régions
    if ($action === 'regions') {
        $rows = $pdo->query("SELECT IDREG AS id, NOMREG AS nom, COALESCE(LAT,'') AS lat, COALESCE(LON,'') AS lon FROM region ORDER BY NOMREG ASC")->fetchAll();
        sr(['regions' => $rows]);
    }

    // Districts d'une région
    if ($action === 'districts') {
        $rid = ig('region_id'); if ($rid<=0) sr(null,"region_id requis.",400);
        $s = $pdo->prepare("SELECT IDDIST AS id, NOMDIST AS nom, COALESCE(LAT,'') AS lat, COALESCE(LON,'') AS lon FROM district WHERE IDREG=:r ORDER BY NOMDIST ASC");
        $s->execute([':r'=>$rid]); sr(['districts'=>$s->fetchAll()]);
    }

    // Villes d'une région (ville.IDREG = region.IDREG directement)
    if ($action === 'villes') {
        $rid = ig('region_id'); if ($rid<=0) sr(null,"region_id requis.",400);
        try {
            $s = $pdo->prepare("SELECT ID AS id, VILLE AS nom, COALESCE(LAT,'') AS lat, COALESCE(LON,'') AS lon FROM ville WHERE IDREG=:r ORDER BY VILLE ASC");
            $s->execute([':r'=>$rid]); sr(['villes'=>$s->fetchAll()]);
        } catch (PDOException $e) { sr(['villes'=>[]]); }
    }

    // Communes d'une ville
    if ($action === 'communes') {
        $vid = ig('ville_id'); if ($vid<=0) sr(null,"ville_id requis.",400);
        try {
            $s = $pdo->prepare("SELECT ID AS id, COMMUNE AS nom, COALESCE(LAT,'') AS lat, COALESCE(LON,'') AS lon FROM commune WHERE IDVILLE=:v ORDER BY COMMUNE ASC");
            $s->execute([':v'=>$vid]); sr(['communes'=>$s->fetchAll()]);
        } catch (PDOException $e) { sr(['communes'=>[]]); }
    }

    // Quartiers d'une commune
    if ($action === 'quartiers') {
        $cid = ig('commune_id'); if ($cid<=0) sr(null,"commune_id requis.",400);
        try {
            $s = $pdo->prepare("SELECT ID AS id, QUARTIER AS nom, COALESCE(LAT,'') AS lat, COALESCE(LON,'') AS lon FROM quartier WHERE IDCOMMUNE=:c ORDER BY QUARTIER ASC");
            $s->execute([':c'=>$cid]); sr(['quartiers'=>$s->fetchAll()]);
        } catch (PDOException $e) { sr(['quartiers'=>[]]); }
    }

    sr(null,"Action inconnue.",400);
}

// =============================================================================
// POST — création d'entités géographiques + centre
// =============================================================================
if ($method === 'POST') {
    $data   = gb();
    $action = sg('action');

    // Région
    if ($action === 'region') {
        $nom = cl($data['nom']??''); $lat=gps($data['lat']??'0'); $lon=gps($data['lon']??'0');
        if (strlen($nom)<2) sr(null,"Nom trop court (min. 2 car.).",422);
        $c=$pdo->prepare("SELECT IDREG FROM region WHERE NOMREG=:n"); $c->execute([':n'=>$nom]);
        if ($c->fetch()) sr(null,"Cette région existe déjà.",409);
        $s=$pdo->prepare("INSERT INTO region (NOMREG,LAT,LON) VALUES (:n,:la,:lo)");
        $s->execute([':n'=>$nom,':la'=>$lat,':lo'=>$lon]);
        sr(['id'=>(int)$pdo->lastInsertId(),'nom'=>$nom,'lat'=>$lat,'lon'=>$lon], "Région «{$nom}» créée.", 201);
    }

    // District
    if ($action === 'district') {
        $nom = cl($data['nom']??''); $rid=(int)($data['region_id']??0);
        $lat=gps($data['lat']??'0'); $lon=gps($data['lon']??'0');
        if (strlen($nom)<2) sr(null,"Nom trop court (min. 2 car.).",422);
        if ($rid<=0) sr(null,"region_id obligatoire.",422);
        $c=$pdo->prepare("SELECT IDDIST FROM district WHERE NOMDIST=:n AND IDREG=:r"); $c->execute([':n'=>$nom,':r'=>$rid]);
        if ($c->fetch()) sr(null,"Ce district existe déjà.",409);
        $s=$pdo->prepare("INSERT INTO district (NOMDIST,IDREG,LAT,LON) VALUES (:n,:r,:la,:lo)");
        $s->execute([':n'=>$nom,':r'=>$rid,':la'=>$lat,':lo'=>$lon]);
        sr(['id'=>(int)$pdo->lastInsertId(),'nom'=>$nom,'lat'=>$lat,'lon'=>$lon], "District «{$nom}» créé.", 201);
    }

    // Ville (liée à IDREG directement, pas IDDIST)
    if ($action === 'ville') {
        $nom = cl($data['nom']??''); $rid=(int)($data['region_id']??0);
        $lat=gps($data['lat']??'0'); $lon=gps($data['lon']??'0');
        if (strlen($nom)<2) sr(null,"Nom trop court (min. 2 car.).",422);
        if ($rid<=0) sr(null,"region_id obligatoire.",422);
        $c=$pdo->prepare("SELECT ID FROM ville WHERE VILLE=:n AND IDREG=:r"); $c->execute([':n'=>$nom,':r'=>$rid]);
        if ($c->fetch()) sr(null,"Cette ville existe déjà.",409);
        $s=$pdo->prepare("INSERT INTO ville (VILLE,IDREG,LAT,LON) VALUES (:n,:r,:la,:lo)");
        $s->execute([':n'=>$nom,':r'=>$rid,':la'=>$lat,':lo'=>$lon]);
        sr(['id'=>(int)$pdo->lastInsertId(),'nom'=>$nom,'lat'=>$lat,'lon'=>$lon], "Ville «{$nom}» créée.", 201);
    }

    // Commune
    if ($action === 'commune') {
        $nom = cl($data['nom']??''); $vid=(int)($data['ville_id']??0);
        $lat=gps($data['lat']??'0'); $lon=gps($data['lon']??'0');
        if (strlen($nom)<2) sr(null,"Nom trop court (min. 2 car.).",422);
        if ($vid<=0) sr(null,"ville_id obligatoire.",422);
        $c=$pdo->prepare("SELECT ID FROM commune WHERE COMMUNE=:n AND IDVILLE=:v"); $c->execute([':n'=>$nom,':v'=>$vid]);
        if ($c->fetch()) sr(null,"Cette commune existe déjà.",409);
        $s=$pdo->prepare("INSERT INTO commune (COMMUNE,IDVILLE,LAT,LON) VALUES (:n,:v,:la,:lo)");
        $s->execute([':n'=>$nom,':v'=>$vid,':la'=>$lat,':lo'=>$lon]);
        sr(['id'=>(int)$pdo->lastInsertId(),'nom'=>$nom,'lat'=>$lat,'lon'=>$lon], "Commune «{$nom}» créée.", 201);
    }

    // Quartier
    if ($action === 'quartier') {
        $nom = cl($data['nom']??''); $cid=(int)($data['commune_id']??0);
        $lat=gps($data['lat']??'0'); $lon=gps($data['lon']??'0');
        if (strlen($nom)<2) sr(null,"Nom trop court (min. 2 car.).",422);
        if ($cid<=0) sr(null,"commune_id obligatoire.",422);
        $c=$pdo->prepare("SELECT ID FROM quartier WHERE QUARTIER=:n AND IDCOMMUNE=:c"); $c->execute([':n'=>$nom,':c'=>$cid]);
        if ($c->fetch()) sr(null,"Ce quartier existe déjà.",409);
        $s=$pdo->prepare("INSERT INTO quartier (QUARTIER,IDCOMMUNE,LAT,LON) VALUES (:n,:c,:la,:lo)");
        $s->execute([':n'=>$nom,':c'=>$cid,':la'=>$lat,':lo'=>$lon]);
        sr(['id'=>(int)$pdo->lastInsertId(),'nom'=>$nom,'lat'=>$lat,'lon'=>$lon], "Quartier «{$nom}» créé.", 201);
    }

    // Centre
    if ($action === 'centre') {
        $nom     = cl($data['nom']??'');
        $id_dist = (int)($data['id_district']??0);
        $lat     = gps($data['lat']??'0');
        $lon     = gps($data['lon']??'0');
        $resp    = cl($data['responsable']??'');
        $contact = cl($data['contact']??'');
        $nature  = in_array((int)($data['nature_id']??1),[1,2,3,4]) ? (int)$data['nature_id'] : 1;
        $reabo   = isset($data['reabonnement_sms']) ? (int)(bool)$data['reabonnement_sms'] : 0;
        $id_comm = isset($data['id_commune']) ? (int)$data['id_commune'] : null;
        if (strlen($nom)<2) sr(null,"Nom du centre trop court (min. 2 car.).",422);
        if ($id_dist<=0)    sr(null,"District obligatoire.",422);
        $c=$pdo->prepare("SELECT IDDIST FROM district WHERE IDDIST=:id"); $c->execute([':id'=>$id_dist]);
        if (!$c->fetch()) sr(null,"District introuvable.",404);
        $s=$pdo->prepare("INSERT INTO centre (IDDIST,NOMCENTR,RESPONSABLE,CONTACT,LAT,LON,NATURECENTRE_ID,REABONNEMENT_SMS,IDCOMMUNE) VALUES (:d,:n,:re,:co,:la,:lo,:na,:rb,:cm)");
        $s->execute([':d'=>$id_dist,':n'=>$nom,':re'=>$resp,':co'=>$contact,':la'=>$lat,':lo'=>$lon,':na'=>$nature,':rb'=>$reabo,':cm'=>$id_comm]);
        sr(['id'=>(int)$pdo->lastInsertId()], "Centre créé avec succès.", 201);
    }

    sr(null,"Action inconnue.",400);
}

// =============================================================================
// PUT — mise à jour des coordonnées GPS d'une entité géographique
//
// Appelé par la modale "Modifier le Centre" au clic "Enregistrer"
// pour persister les Lat/Lon modifiés sur chaque niveau géo sélectionné.
//
// URL  : PUT ?action=update_geo&type=<type>&id=<id>
// Types: region | district | ville | commune | quartier
// Body : { "lat": "5.294508", "lon": "-4.004937" }
// =============================================================================
if ($method === 'PUT') {
    $data   = gb();
    $action = sg('action');
    $id     = ig('id');

    if ($action === 'update_geo') {
        $type = sg('type');

        if ($id <= 0) sr(null, "id requis.", 400);
        if (!in_array($type, ['region','district','ville','commune','quartier'])) {
            sr(null, "type invalide. Valeurs acceptées : region, district, ville, commune, quartier.", 400);
        }

        $lat = gps($data['lat'] ?? '0');
        $lon = gps($data['lon'] ?? '0');

        // Mapping type → table + clé primaire
        $map = [
            'region'   => ['table' => 'region',   'pk' => 'IDREG'  ],
            'district' => ['table' => 'district',  'pk' => 'IDDIST' ],
            'ville'    => ['table' => 'ville',     'pk' => 'ID'     ],
            'commune'  => ['table' => 'commune',   'pk' => 'ID'     ],
            'quartier' => ['table' => 'quartier',  'pk' => 'ID'     ],
        ];
        $cfg = $map[$type];

        $s = $pdo->prepare("UPDATE {$cfg['table']} SET LAT=:lat, LON=:lon WHERE {$cfg['pk']}=:id");
        $s->execute([':lat' => $lat, ':lon' => $lon, ':id' => $id]);

        if ($s->rowCount() === 0) {
            sr(null, "Entité introuvable ou coordonnées déjà identiques.", 404);
        }

        sr(
            ['id' => $id, 'type' => $type, 'lat' => $lat, 'lon' => $lon],
            ucfirst($type) . " GPS mis à jour.",
            200
        );
    }

    sr(null, "Action inconnue.", 400);
}

// =============================================================================
// Méthode non prise en charge
// =============================================================================
sr(null, "Méthode non autorisée.", 405);