<?php
require_once __DIR__ . '/../includes/auth.php';
requireRoles(['Pimpinan']);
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
    require __DIR__ . '/../config/config_patroli.php';
    $result = $patrolConn->query(
        'SELECT id_teknisi, MAX(username) AS username
         FROM laporan_patroli
         WHERE id_teknisi IS NOT NULL
         GROUP BY id_teknisi
         ORDER BY id_teknisi ASC'
    );

    $technicians = [];
    while ($row = $result->fetch_assoc()) {
        $technicians[] = [
            'id_teknisi' => (int) $row['id_teknisi'],
            'username' => $row['username']
        ];
    }

    respond(200, ['success' => true, 'data' => $technicians]);
} catch (mysqli_sql_exception $error) {
    error_log('Gagal mengambil daftar teknisi patroli: ' . $error->getMessage());
    respond(503, [
        'success' => false,
        'message' => 'Daftar teknisi patroli belum dapat dimuat.'
    ]);
}
?>
