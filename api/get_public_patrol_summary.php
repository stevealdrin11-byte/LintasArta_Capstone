<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function respond($status, $payload)
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit();
}

try {
    require __DIR__ . '/../config/config_publication.php';
    if (!PATROL_SUMMARY_PARTNER_PERMISSION_CONFIRMED) {
        respond(200, [
            'success' => true,
            'published' => false
        ]);
    }

    require __DIR__ . '/../config/config.php';
    require_once __DIR__ . '/../includes/patrol_publication.php';
    if (!getPatrolPublicationApproval($conn)) {
        respond(200, [
            'success' => true,
            'published' => false
        ]);
    }

    require __DIR__ . '/../config/config_patroli.php';
    $result = $patrolConn->query(
        "SELECT latitude, longitude
         FROM laporan_patroli
         WHERE LOWER(TRIM(status_laporan)) = 'disetujui'"
    );
    $approvedReports = 0;
    $areaBuckets = [];
    while ($row = $result->fetch_assoc()) {
        $approvedReports++;
        $latitude = filter_var(trim((string) $row['latitude']), FILTER_VALIDATE_FLOAT);
        $longitude = filter_var(trim((string) $row['longitude']), FILTER_VALIDATE_FLOAT);
        if (
            $latitude === false
            || $longitude === false
            || $latitude < -90
            || $latitude > 90
            || $longitude < -180
            || $longitude > 180
        ) {
            continue;
        }

        $approximateLatitude = round((float) $latitude, 1);
        $approximateLongitude = round((float) $longitude, 1);
        $areaKey = number_format($approximateLatitude, 1, '.', '')
            . ':'
            . number_format($approximateLongitude, 1, '.', '');
        if (!isset($areaBuckets[$areaKey])) {
            $areaBuckets[$areaKey] = [
                'latitude' => $approximateLatitude,
                'longitude' => $approximateLongitude,
                'reports' => 0
            ];
        }
        $areaBuckets[$areaKey]['reports']++;
    }

    $publicAreas = [];
    foreach ($areaBuckets as $area) {
        if ($area['reports'] >= 3) {
            $publicAreas[] = $area;
        }
    }
    usort($publicAreas, function ($first, $second) {
        return $second['reports'] <=> $first['reports'];
    });

    respond(200, [
        'success' => true,
        'published' => true,
        'data' => [
            'approved_reports' => $approvedReports,
            'areas' => $publicAreas
        ]
    ]);
} catch (mysqli_sql_exception $error) {
    error_log('Gagal mengambil ringkasan publik patroli: ' . $error->getMessage());
    respond(503, [
        'success' => false,
        'message' => 'Ringkasan monitoring belum dapat dimuat.'
    ]);
}
?>
