<?php
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
require_once __DIR__ . '/../includes/auth.php';
requireRoles(['Admin', 'Pimpinan']);
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');

function respond($status, $payload)
{
    header('Content-Type: application/json; charset=utf-8');
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    respond(405, ['success' => false, 'message' => 'Metode permintaan tidak diizinkan.']);
}

$archiveId = filter_input(
    INPUT_GET,
    'id',
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);
if ($archiveId === false || $archiveId === null) {
    respond(400, ['success' => false, 'message' => 'Arsip PDF tidak valid.']);
}

try {
    require __DIR__ . '/../config/config.php';
    require __DIR__ . '/../config/config_patrol_pdf.php';

    $statement = $conn->prepare(
        'SELECT filename FROM patrol_pdf_archives WHERE id = ?'
    );
    $statement->bind_param('i', $archiveId);
    $statement->execute();
    $archive = $statement->get_result()->fetch_assoc();
    $statement->close();
    if ($archive === null) {
        respond(404, ['success' => false, 'message' => 'Arsip PDF tidak ditemukan.']);
    }

    $filename = (string) $archive['filename'];
    if (!preg_match('/\A[a-f0-9]{32}\.pdf\z/', $filename)) {
        error_log('Nama file arsip PDF tidak valid untuk arsip ' . $archiveId . '.');
        respond(500, ['success' => false, 'message' => 'File arsip PDF tidak dapat dibuka.']);
    }

    $filePath = PATROL_PDF_STORAGE_DIR . DIRECTORY_SEPARATOR . $filename;
    if (!is_file($filePath) || !is_readable($filePath)) {
        respond(404, ['success' => false, 'message' => 'File arsip PDF tidak tersedia di penyimpanan.']);
    }

    header('Content-Type: application/pdf');
    header('Content-Length: ' . filesize($filePath));
    header('Content-Disposition: inline; filename="laporan-patroli.pdf"');
    readfile($filePath);
} catch (mysqli_sql_exception $error) {
    error_log('Gagal membuka arsip PDF patroli: ' . $error->getMessage());
    respond(503, ['success' => false, 'message' => 'Arsip PDF belum tersedia.']);
}
?>
