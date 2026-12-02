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

$userId = filter_var(
    $currentUser['id'] ?? null,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);
if ($userId === false) {
    respond(403, ['success' => false, 'message' => 'Akun Admin tidak valid untuk mengunggah PDF.']);
}

if (
    !isset($_FILES['pdf'])
    || !is_array($_FILES['pdf'])
    || !isset(
        $_FILES['pdf']['name'],
        $_FILES['pdf']['tmp_name'],
        $_FILES['pdf']['error'],
        $_FILES['pdf']['size']
    )
    || !is_string($_FILES['pdf']['name'])
    || !is_string($_FILES['pdf']['tmp_name'])
) {
    respond(400, ['success' => false, 'message' => 'Pilih file PDF terlebih dahulu.']);
}

$uploadErrorMessages = [
    UPLOAD_ERR_INI_SIZE => 'Ukuran PDF melebihi batas server.',
    UPLOAD_ERR_FORM_SIZE => 'Ukuran PDF melebihi batas formulir.',
    UPLOAD_ERR_PARTIAL => 'Unggahan PDF tidak selesai.',
    UPLOAD_ERR_NO_FILE => 'Pilih file PDF terlebih dahulu.',
    UPLOAD_ERR_NO_TMP_DIR => 'Folder sementara server tidak tersedia.',
    UPLOAD_ERR_CANT_WRITE => 'Server tidak dapat menyimpan PDF.',
    UPLOAD_ERR_EXTENSION => 'Unggahan dihentikan oleh konfigurasi server.'
];
$uploadError = (int) $_FILES['pdf']['error'];
if ($uploadError !== UPLOAD_ERR_OK) {
    respond(400, [
        'success' => false,
        'message' => $uploadErrorMessages[$uploadError] ?? 'PDF gagal diunggah.'
    ]);
}

$temporaryFile = $_FILES['pdf']['tmp_name'];
$maximumFileSize = 20 * 1024 * 1024;
if (
    !is_uploaded_file($temporaryFile)
    || (int) $_FILES['pdf']['size'] <= 0
    || (int) $_FILES['pdf']['size'] > $maximumFileSize
) {
    respond(413, ['success' => false, 'message' => 'Ukuran PDF harus lebih dari 0 dan maksimal 20 MB.']);
}

$originalFilename = basename(str_replace('\\', '/', (string) $_FILES['pdf']['name']));
if (
    $originalFilename === ''
    || strlen($originalFilename) > 255
    || strtolower(pathinfo($originalFilename, PATHINFO_EXTENSION)) !== 'pdf'
) {
    respond(415, ['success' => false, 'message' => 'Pilih file dengan ekstensi PDF.']);
}

$fileInfo = finfo_open(FILEINFO_MIME_TYPE);
if ($fileInfo === false) {
    respond(503, ['success' => false, 'message' => 'Validasi tipe file PDF tidak tersedia.']);
}
$mimeType = finfo_file($fileInfo, $temporaryFile);
finfo_close($fileInfo);
$fileHandle = fopen($temporaryFile, 'rb');
$fileSignature = $fileHandle === false ? false : fread($fileHandle, 5);
if ($fileHandle !== false) {
    fclose($fileHandle);
}
if ($mimeType !== 'application/pdf' || $fileSignature !== '%PDF-') {
    respond(415, ['success' => false, 'message' => 'File yang dipilih bukan PDF yang valid.']);
}

$sha256 = hash_file('sha256', $temporaryFile);
if (!is_string($sha256)) {
    respond(500, ['success' => false, 'message' => 'Server gagal memeriksa file PDF.']);
}

$storedPath = null;
try {
    require __DIR__ . '/../config/config.php';
    require __DIR__ . '/../config/config_patrol_pdf.php';

    $duplicateStatement = $conn->prepare(
        'SELECT id FROM patrol_pdf_archives WHERE sha256 = ? LIMIT 1'
    );
    $duplicateStatement->bind_param('s', $sha256);
    $duplicateStatement->execute();
    $isDuplicate = $duplicateStatement->get_result()->num_rows > 0;
    $duplicateStatement->close();
    if ($isDuplicate) {
        respond(409, ['success' => false, 'message' => 'PDF yang sama sudah pernah diunggah.']);
    }

    $storageDirectory = PATROL_PDF_STORAGE_DIR;
    if (
        !is_dir($storageDirectory)
        && !mkdir($storageDirectory, 0750, true)
        && !is_dir($storageDirectory)
    ) {
        respond(503, ['success' => false, 'message' => 'Folder penyimpanan PDF privat tidak dapat disiapkan.']);
    }

    try {
        $filename = bin2hex(random_bytes(16)) . '.pdf';
    } catch (Random\RandomException $error) {
        error_log('Gagal membuat nama file arsip PDF: ' . $error->getMessage());
        respond(503, ['success' => false, 'message' => 'PDF belum dapat disimpan. Coba lagi.']);
    }

    $storedPath = $storageDirectory . DIRECTORY_SEPARATOR . $filename;
    if (!move_uploaded_file($temporaryFile, $storedPath)) {
        respond(500, ['success' => false, 'message' => 'Server gagal menyimpan PDF laporan.']);
    }

    $statement = $conn->prepare(
        'INSERT INTO patrol_pdf_archives
            (original_filename, filename, sha256, report_date, uploaded_by)
         VALUES (?, ?, ?, CURRENT_DATE(), ?)'
    );
    $statement->bind_param('sssi', $originalFilename, $filename, $sha256, $userId);
    $statement->execute();
    $archiveId = $statement->insert_id;
    $statement->close();

    respond(200, [
        'success' => true,
        'id' => $archiveId,
        'message' => 'PDF berhasil diarsipkan berdasarkan waktu unggah.'
    ]);
} catch (mysqli_sql_exception $error) {
    if ($storedPath !== null && is_file($storedPath) && !unlink($storedPath)) {
        error_log('Gagal membersihkan PDF setelah penyimpanan arsip gagal.');
    }
    if ((int) $error->getCode() === 1062) {
        respond(409, ['success' => false, 'message' => 'PDF yang sama sudah pernah diunggah.']);
    }
    error_log('Gagal menyimpan arsip PDF patroli: ' . $error->getMessage());
    respond(503, ['success' => false, 'message' => 'PDF belum dapat disimpan. Pastikan migrasi arsip PDF sudah dijalankan.']);
}
?>
