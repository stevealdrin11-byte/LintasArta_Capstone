<?php
require_once __DIR__ . '/../includes/auth.php';
$currentUser = requireRoles(['Admin', 'Pimpinan', 'Teknisi']);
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
    require __DIR__ . '/../config/config.php';
    require_once __DIR__ . '/../config/config_patrol_photo.php';

    $photoMappings = [];
    $photoMappingResult = $conn->query(
        'SELECT report_id, filename FROM patrol_report_photos'
    );
    while ($photoMapping = $photoMappingResult->fetch_assoc()) {
        $photoMappings[(int) $photoMapping['report_id']] = basename((string) $photoMapping['filename']);
    }

    $reportSql = 'SELECT id, id_teknisi, username, lokasi_area, latitude, longitude, akurasi_gps,
                         kondisi_fisik, potensi_ancaman, catatan, status_laporan, foto, tanggal, admin_revisi
                  FROM laporan_patroli';
    if (strtolower($currentUser['role']) === 'teknisi') {
        $technicianId = (int) ($currentUser['id_teknisi'] ?? 0);
        if ($technicianId <= 0) {
            respond(403, ['success' => false, 'message' => 'Akun Teknisi belum ditautkan ke data patroli.']);
        }
        $reportsStatement = $patrolConn->prepare(
            $reportSql . ' WHERE id_teknisi = ? ORDER BY tanggal DESC, id DESC'
        );
        $reportsStatement->bind_param('i', $technicianId);
        $reportsStatement->execute();
        $reportsResult = $reportsStatement->get_result();
    } else {
        $reportsResult = $patrolConn->query($reportSql . ' ORDER BY tanggal DESC, id DESC');
    }

    $photoDirectory = PATROL_PHOTO_STORAGE_DIR;
    $reports = [];
    while ($row = $reportsResult->fetch_assoc()) {
        $mappedPhoto = $photoMappings[(int) $row['id']] ?? '';
        $sourcePhoto = basename((string) $row['foto']);
        $availablePhoto = '';
        foreach ([$mappedPhoto, $sourcePhoto] as $candidate) {
            if ($candidate !== '' && is_file($photoDirectory . DIRECTORY_SEPARATOR . $candidate)) {
                $availablePhoto = $candidate;
                break;
            }
        }
        $row['foto'] = $availablePhoto !== ''
            ? $availablePhoto
            : ($mappedPhoto !== '' ? $mappedPhoto : $sourcePhoto);
        $row['foto_tersedia'] = $availablePhoto !== '';
        $reports[] = $row;
    }
    if (isset($reportsStatement)) {
        $reportsStatement->close();
    }

    $routesResult = $patrolConn->query(
        'SELECT id, kode_patok, nama_objek, latitude, longitude, altitude, keterangan
         FROM jalur_patroli
         ORDER BY id ASC'
    );
    $routePoints = [];
    while ($row = $routesResult->fetch_assoc()) {
        $routePoints[] = $row;
    }

    respond(200, [
        'success' => true,
        'data' => [
            'reports' => $reports,
            'route_points' => $routePoints
        ]
    ]);
} catch (mysqli_sql_exception $error) {
    error_log('Gagal mengambil data patroli: ' . $error->getMessage());
    respond(503, [
        'success' => false,
        'message' => 'Data patroli tidak tersedia. Pastikan database patroli sudah diimpor.'
    ]);
}
?>
