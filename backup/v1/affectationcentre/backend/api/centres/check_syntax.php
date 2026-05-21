<?php
header("Content-Type: application/json");
$file = __DIR__ . '/affiche_centres.php';
$content = file_get_contents($file);

echo json_encode([
    'contient_mixed' => strpos($content, 'mixed $data') !== false,
    'contient_never' => strpos($content, '): never') !== false,
    'contient_void'  => strpos($content, '): void') !== false,
    'taille_fichier' => filesize($file) . ' octets',
    'date_modif'     => date('Y-m-d H:i:s', filemtime($file)),
]);

