<?php
declare(strict_types=1);

const MAX_COVER_BYTES = 1048576;
$method = $_SERVER['REQUEST_METHOD'] ?? '';
$id = $_GET['id'] ?? '';
if (PHP_SAPI !== 'cli' && (!is_string($id) || !preg_match('/\A[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\z/', $id))) {
    http_response_code(404);
    exit;
}

try {
    $config = require dirname(__DIR__, 2) . '/tvplus-media-private.php';
    if (!is_array($config) || empty($config['service_key'])) {
        throw new RuntimeException('Private media configuration unavailable');
    }
    $pdo = new PDO('mysql:host=localhost;dbname=' . $config['database'] . ';charset=utf8mb4',
        $config['user'], $config['password'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);

    if (PHP_SAPI === 'cli') {
        if (($argv[1] ?? '') !== 'install') exit(2);
        $pdo->exec('CREATE TABLE IF NOT EXISTS tvp_cover_objects (
            id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
            image MEDIUMBLOB NOT NULL
        ) ENGINE=InnoDB');
        echo "MYSQL_MEDIA_READY\n";
        exit;
    }

    if ($method === 'GET' || $method === 'HEAD') {
        $query = $pdo->prepare('SELECT image FROM tvp_cover_objects WHERE id = ?');
        $query->execute([$id]);
        $image = $query->fetchColumn();
        if ($image === false) {
            http_response_code(404);
            exit;
        }
        header('Content-Type: image/webp');
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: public, max-age=31536000, immutable');
        header('Content-Length: ' . strlen($image));
        if ($method === 'GET') echo $image;
        exit;
    }

    header('Cache-Control: no-store');
    if (!in_array($method, ['PUT', 'DELETE'], true)) {
        header('Allow: GET, HEAD, PUT, DELETE');
        http_response_code(405);
        exit;
    }
    if (!hash_equals($config['service_key'], $_SERVER['HTTP_X_TVPLUS_MEDIA_KEY'] ?? '')) {
        http_response_code(403);
        exit;
    }
    if ($method === 'DELETE') {
        $pdo->prepare('DELETE FROM tvp_cover_objects WHERE id = ?')->execute([$id]);
        http_response_code(204);
        exit;
    }

    $image = file_get_contents('php://input', false, null, 0, MAX_COVER_BYTES + 1);
    if ($image === false || strlen($image) > MAX_COVER_BYTES) {
        http_response_code(413);
        exit;
    }
    $info = @getimagesizefromstring($image);
    if (!$info || $info[2] !== IMAGETYPE_WEBP || $info[0] !== 1200 || $info[1] !== 630) {
        http_response_code(415);
        exit;
    }
    $query = $pdo->prepare('INSERT INTO tvp_cover_objects (id,image) VALUES (?,?)');
    $query->bindValue(1, $id);
    $query->bindValue(2, $image, PDO::PARAM_LOB);
    $query->execute();
    http_response_code(201);
} catch (Throwable $error) {
    error_log('TV+ MySQL media: ' . $error->getMessage());
    http_response_code(503);
    if (PHP_SAPI === 'cli') exit(1);
}
