<?php
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
require_once __DIR__ . '/../includes/auth.php';
$currentUser = requireRoles(['Admin']);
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

$reportId = filter_var(
    $_POST['report_id'] ?? null,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);
if ($reportId === false) {
    respond(400, ['success' => false, 'message' => 'Laporan patroli tidak valid.']);
}

if (!isset($_FILES['photo'])) {
    respond(400, ['success' => false, 'message' => 'Pilih foto terlebih dahulu.']);
}

$uploadErrorMessages = [
    UPLOAD_ERR_INI_SIZE => 'Ukuran foto melebihi batas server.',
    UPLOAD_ERR_FORM_SIZE => 'Ukuran foto melebihi batas formulir.',
    UPLOAD_ERR_PARTIAL => 'Unggahan foto tidak selesai.',
    UPLOAD_ERR_NO_FILE => 'Pilih foto terlebih dahulu.',
    UPLOAD_ERR_NO_TMP_DIR => 'Folder sementara server tidak tersedia.',
    UPLOAD_ERR_CANT_WRITE => 'Server tidak dapat menyimpan foto.',
    UPLOAD_ERR_EXTENSION => 'Unggahan dihentikan oleh konfigurasi server.'
];
$uploadError = (int) $_FILES['photo']['error'];
if ($uploadError !== UPLOAD_ERR_OK) {
    respond(400, [
        'success' => false,
        'message' => $uploadErrorMessages[$uploadError] ?? 'Foto gagal diunggah.'
    ]);
}

$temporaryFile = $_FILES['photo']['tmp_name'];
$maximumFileSize = 5 * 1024 * 1024;
if (!is_uploaded_file($temporaryFile) || (int) $_FILES['photo']['size'] > $maximumFileSize) {
    respond(413, [
        'success' => false,
        'message' => 'Unggah foto JPG, PNG, atau WebP dengan ukuran maksimal 5 MB.'
    ]);
}

$fileInfo = finfo_open(FILEINFO_MIME_TYPE);
if ($fileInfo === false) {
    respond(503, ['success' => false, 'message' => 'Validasi jenis foto tidak tersedia.']);
}
$mimeType = finfo_file($fileInfo, $temporaryFile);
finfo_close($fileInfo);

$allowedTypes = [
    'image/jpeg' => 'jpg',
    'image/png' => 'png',
    'image/webp' => 'webp'
];
if (!is_string($mimeType) || !isset($allowedTypes[$mimeType])) {
    respond(415, [
        'success' => false,
        'message' => 'Jenis foto tidak didukung. Gunakan JPG, PNG, atau WebP.'
    ]);
}

$userId = filter_var($currentUser['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
if ($userId === false) {
    respond(403, ['success' => false, 'message' => 'Akun Admin tidak valid untuk mengunggah foto.']);
}

$destination = null;
try {
    require __DIR__ . '/../config/config_patroli.php';
    $reportStatement = $patrolConn->prepare(
        'SELECT id FROM laporan_patroli WHERE id = ?'
    );
    $reportStatement->bind_param('i', $reportId);
    $reportStatement->execute();
    $reportExists = $reportStatement->get_result()->num_rows > 0;
    $reportStatement->close();
    if (!$reportExists) {
        respond(404, ['success' => false, 'message' => 'Laporan patroli tidak ditemukan.']);
    }

    require __DIR__ . '/../config/config.php';
    require_once __DIR__ . '/../config/config_patrol_photo.php';

    $existingStatement = $conn->prepare(
        'SELECT filename FROM patrol_report_photos WHERE report_id = ?'
    );
    $existingStatement->bind_param('i', $reportId);
    $existingStatement->execute();
    $existingPhoto = $existingStatement->get_result()->fetch_assoc();
    $existingStatement->close();
    $existingFilename = $existingPhoto === null
        ? ''
        : basename((string) $existingPhoto['filename']);

    $storageDirectory = PATROL_PHOTO_STORAGE_DIR;
    if (
        !is_dir($storageDirectory)
        && !mkdir($storageDirectory, 0750, true)
        && !is_dir($storageDirectory)
    ) {
        respond(503, ['success' => false, 'message' => 'Folder penyimpanan foto tidak dapat disiapkan.']);
    }

    try {
        $filename = bin2hex(random_bytes(16)) . '.' . $allowedTypes[$mimeType];
    } catch (Random\RandomException $error) {
        error_log('Gagal membuat nama file foto patroli: ' . $error->getMessage());
        respond(503, ['success' => false, 'message' => 'Foto belum dapat disimpan. Coba lagi.']);
    }

    $destination = $storageDirectory . DIRECTORY_SEPARATOR . $filename;
    if (!move_uploaded_file($temporaryFile, $destination)) {
        respond(500, ['success' => false, 'message' => 'Server gagal menyimpan foto patroli.']);
    }

    $statement = $conn->prepare(
        'INSERT INTO patrol_report_photos (report_id, filename, uploaded_by)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
            filename = ?, uploaded_by = ?, uploaded_at = CURRENT_TIMESTAMP'
    );
    $statement->bind_param('isisi', $reportId, $filename, $userId, $filename, $userId);
    $statement->execute();
    $statement->close();

    if ($existingFilename !== '' && $existingFilename !== $filename) {
        $oldPhotoPath = $storageDirectory . DIRECTORY_SEPARATOR . $existingFilename;
        if (is_file($oldPhotoPath) && !unlink($oldPhotoPath)) {
            error_log('Gagal menghapus foto patroli lama untuk laporan ' . $reportId . '.');
        }
    }

    respond(200, [
        'success' => true,
        'filename' => $filename,
        'foto_tersedia' => true,
        'message' => 'Foto bukti berhasil diunggah dan hanya dapat dilihat oleh staf yang berwenang.'
    ]);
} catch (mysqli_sql_exception $error) {
    if ($destination !== null && is_file($destination) && !unlink($destination)) {
        error_log('Gagal membersihkan foto patroli setelah penyimpanan gagal.');
    }
    error_log('Gagal mengunggah foto patroli: ' . $error->getMessage());
    respond(503, ['success' => false, 'message' => 'Foto patroli belum dapat disimpan.']);
}
?>
