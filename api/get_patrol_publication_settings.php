<?php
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
    require __DIR__ . '/../config/config_publication.php';
    require __DIR__ . '/../config/config.php';
    require_once __DIR__ . '/../includes/patrol_publication.php';

    $approved = getPatrolPublicationApproval($conn);
    $partnerPermission = PATROL_SUMMARY_PARTNER_PERMISSION_CONFIRMED;

    respond(200, [
        'success' => true,
        'partner_permission_confirmed' => $partnerPermission,
        'approved' => $approved,
        'active' => $partnerPermission && $approved
    ]);
} catch (mysqli_sql_exception $error) {
    error_log('Gagal mengambil pengaturan publikasi patroli: ' . $error->getMessage());
    respond(503, [
        'success' => false,
        'message' => 'Pengaturan publikasi belum dapat dimuat. Pastikan tabel pengaturan sudah disiapkan.'
    ]);
}
?>
