<?php
require_once __DIR__ . '/../includes/auth.php';
$currentUser = requireRoles(['Admin', 'Pimpinan']);
header('Cache-Control: no-store, private');

function respond($status, $payload)
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    respond(405, ['success' => false, 'message' => 'Metode permintaan tidak diizinkan.']);
}

$approvedValue = $_POST['approved'] ?? null;
if (!in_array($approvedValue, ['0', '1'], true)) {
    respond(400, ['success' => false, 'message' => 'Status publikasi tidak valid.']);
}

$approved = $approvedValue === '1';

try {
    require __DIR__ . '/../config/config_publication.php';
    if ($approved && !PATROL_SUMMARY_PARTNER_PERMISSION_CONFIRMED) {
        respond(409, [
            'success' => false,
            'message' => 'Publikasi terkunci sampai izin publikasi dari mitra dikonfirmasi.'
        ]);
    }

    require __DIR__ . '/../config/config.php';
    $statement = $conn->prepare(
        'UPDATE patrol_publication_settings
         SET is_approved = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = 1'
    );
    $approvedInteger = (int) $approved;
    $userId = (int) $currentUser['id'];
    $statement->bind_param('ii', $approvedInteger, $userId);
    $statement->execute();

    if ($statement->affected_rows === 0) {
        $check = $conn->query(
            'SELECT is_approved FROM patrol_publication_settings WHERE id = 1'
        );
        if ($check->num_rows === 0) {
            respond(503, [
                'success' => false,
                'message' => 'Tabel pengaturan publikasi belum diinisialisasi.'
            ]);
        }
    }

    $statement->close();
    respond(200, [
        'success' => true,
        'approved' => $approved,
        'active' => PATROL_SUMMARY_PARTNER_PERMISSION_CONFIRMED && $approved,
        'message' => $approved
            ? 'Ringkasan patroli disetujui untuk ditampilkan.'
            : 'Publikasi ringkasan patroli dinonaktifkan.'
    ]);
} catch (mysqli_sql_exception $error) {
    error_log('Gagal memperbarui persetujuan publikasi patroli: ' . $error->getMessage());
    respond(503, [
        'success' => false,
        'message' => 'Persetujuan publikasi belum dapat disimpan.'
    ]);
}
?>
