<?php
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
require_once __DIR__ . '/../includes/auth.php';
requireRoles(['Admin', 'Pimpinan']);
header('Cache-Control: no-store, private');

function respond($status, $payload)
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    respond(405, ['success' => false, 'message' => 'Metode permintaan tidak diizinkan.']);
}

try {
    require __DIR__ . '/../config/config.php';
    $result = $conn->query(
        'SELECT id, original_filename, DATE(uploaded_at) AS upload_date, uploaded_at
         FROM patrol_pdf_archives
         ORDER BY uploaded_at DESC'
    );

    $archives = [];
    while ($row = $result->fetch_assoc()) {
        $archives[] = $row;
    }

    respond(200, ['success' => true, 'data' => $archives]);
} catch (mysqli_sql_exception $error) {
    error_log('Gagal mengambil arsip PDF patroli: ' . $error->getMessage());
    respond(503, [
        'success' => false,
        'message' => 'Arsip PDF belum tersedia. Pastikan migrasi arsip PDF sudah dijalankan.'
    ]);
}
?>
