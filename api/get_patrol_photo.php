<?php
require_once __DIR__ . '/../includes/auth.php';
$currentUser = requireRoles(['Admin', 'Pimpinan', 'Teknisi']);
header('Cache-Control: private, no-store');

function respond($status, $payload)
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit();
}

$reportId = filter_var(
    $_GET['report_id'] ?? null,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);
if ($reportId === false) {
    respond(400, ['success' => false, 'message' => 'Laporan patroli tidak valid.']);
}

try {
    require __DIR__ . '/../config/config_patroli.php';
    $reportStatement = $patrolConn->prepare(
        'SELECT id_teknisi, foto FROM laporan_patroli WHERE id = ?'
    );
    $reportStatement->bind_param('i', $reportId);
    $reportStatement->execute();
    $report = $reportStatement->get_result()->fetch_assoc();
    $reportStatement->close();
    if ($report === null) {
        respond(404, ['success' => false, 'message' => 'Laporan patroli tidak ditemukan.']);
    }

    if (strtolower((string) $currentUser['role']) === 'teknisi') {
        $technicianId = (int) ($currentUser['id_teknisi'] ?? 0);
        if ($technicianId <= 0 || $technicianId !== (int) $report['id_teknisi']) {
            respond(403, ['success' => false, 'message' => 'Anda tidak memiliki akses ke foto laporan ini.']);
        }
    }

    require __DIR__ . '/../config/config.php';
    require_once __DIR__ . '/../config/config_patrol_photo.php';
    $photoStatement = $conn->prepare(
        'SELECT filename FROM patrol_report_photos WHERE report_id = ?'
    );
    $photoStatement->bind_param('i', $reportId);
    $photoStatement->execute();
    $photoMapping = $photoStatement->get_result()->fetch_assoc();
    $photoStatement->close();

    $mappedFilename = $photoMapping === null
        ? ''
        : basename((string) $photoMapping['filename']);
    $sourceFilename = basename((string) $report['foto']);
    $storageDirectory = realpath(PATROL_PHOTO_STORAGE_DIR);
    if ($storageDirectory === false) {
        respond(404, ['success' => false, 'message' => 'Foto laporan belum tersedia.']);
    }

    $photoPath = null;
    foreach (array_unique([$mappedFilename, $sourceFilename]) as $candidate) {
        if ($candidate === '') {
            continue;
        }
        $candidatePath = realpath($storageDirectory . DIRECTORY_SEPARATOR . $candidate);
        if (
            $candidatePath === false
            || strtolower(rtrim(dirname($candidatePath), '\\/'))
                !== strtolower(rtrim($storageDirectory, '\\/'))
            || !is_file($candidatePath)
        ) {
            continue;
        }
        $photoPath = $candidatePath;
        break;
    }
    if ($photoPath === null) {
        respond(404, ['success' => false, 'message' => 'Foto laporan belum tersedia.']);
    }

    $fileInfo = finfo_open(FILEINFO_MIME_TYPE);
    if ($fileInfo === false) {
        respond(503, ['success' => false, 'message' => 'Foto belum dapat dibaca.']);
    }
    $mimeType = finfo_file($fileInfo, $photoPath);
    finfo_close($fileInfo);

    $extensions = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp'
    ];
    if (!is_string($mimeType) || !isset($extensions[$mimeType])) {
        respond(415, ['success' => false, 'message' => 'Format foto laporan tidak didukung.']);
    }

    header_remove('Content-Type');
    header('Content-Type: ' . $mimeType);
    header('Content-Length: ' . filesize($photoPath));
    header('X-Content-Type-Options: nosniff');
    header('Content-Disposition: inline; filename="patrol-photo.' . $extensions[$mimeType] . '"');
    readfile($photoPath);
} catch (mysqli_sql_exception $error) {
    error_log('Gagal mengambil foto patroli: ' . $error->getMessage());
    respond(503, ['success' => false, 'message' => 'Foto patroli belum dapat dimuat.']);
}
?>
