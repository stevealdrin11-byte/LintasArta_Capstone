<?php
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
require_once __DIR__ . '/../includes/auth.php';
requireRoles(['Admin']);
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

$archiveId = filter_var(
    $_POST['id'] ?? null,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);
if ($archiveId === false || $archiveId === null) {
    respond(400, ['success' => false, 'message' => 'Arsip PDF tidak valid.']);
}

$transactionOpen = false;
$storedPath = null;
$quarantinedPath = null;

try {
    require __DIR__ . '/../config/config.php';
    require __DIR__ . '/../config/config_patrol_pdf.php';

    $conn->begin_transaction();
    $transactionOpen = true;
    $statement = $conn->prepare(
        'SELECT filename FROM patrol_pdf_archives WHERE id = ? FOR UPDATE'
    );
    $statement->bind_param('i', $archiveId);
    $statement->execute();
    $archive = $statement->get_result()->fetch_assoc();
    $statement->close();
    if ($archive === null) {
        $conn->rollback();
        $transactionOpen = false;
        respond(404, ['success' => false, 'message' => 'Arsip PDF tidak ditemukan.']);
    }

    $filename = (string) $archive['filename'];
    if (!preg_match('/\A[a-f0-9]{32}\.pdf\z/', $filename)) {
        error_log('Nama file arsip PDF tidak valid untuk arsip ' . $archiveId . '.');
        $conn->rollback();
        $transactionOpen = false;
        respond(500, ['success' => false, 'message' => 'File arsip PDF tidak dapat dihapus.']);
    }

    $storageDirectory = PATROL_PDF_STORAGE_DIR;
    $storedPath = $storageDirectory . DIRECTORY_SEPARATOR . $filename;
    if (is_link($storedPath) || (file_exists($storedPath) && !is_file($storedPath))) {
        error_log('Lokasi file arsip PDF tidak valid untuk arsip ' . $archiveId . '.');
        $conn->rollback();
        $transactionOpen = false;
        respond(500, ['success' => false, 'message' => 'File arsip PDF tidak dapat dihapus dengan aman.']);
    }

    if (is_file($storedPath)) {
        $quarantinedPath = $storageDirectory
            . DIRECTORY_SEPARATOR
            . '.deleting-'
            . bin2hex(random_bytes(16));
        if (!rename($storedPath, $quarantinedPath)) {
            $conn->rollback();
            $transactionOpen = false;
            respond(500, ['success' => false, 'message' => 'File PDF tidak dapat dipindahkan untuk dihapus.']);
        }
    }

    $deleteStatement = $conn->prepare(
        'DELETE FROM patrol_pdf_archives WHERE id = ?'
    );
    $deleteStatement->bind_param('i', $archiveId);
    $deleteStatement->execute();
    $deletedRows = $deleteStatement->affected_rows;
    $deleteStatement->close();
    if ($deletedRows !== 1) {
        throw new RuntimeException('Arsip PDF tidak terhapus dari database.');
    }

    $conn->commit();
    $transactionOpen = false;

    if ($quarantinedPath !== null && !unlink($quarantinedPath)) {
        error_log('Arsip PDF ' . $archiveId . ' dihapus dari database, tetapi file karantina gagal dibersihkan.');
        respond(500, [
            'success' => false,
            'archiveDeleted' => true,
            'message' => 'Arsip sudah dihapus, tetapi file penyimpanan belum berhasil dibersihkan. Hubungi administrator.'
        ]);
    }

    respond(200, ['success' => true, 'message' => 'Arsip PDF berhasil dihapus.']);
} catch (Throwable $error) {
    if ($transactionOpen) {
        $conn->rollback();
    }
    if (
        $quarantinedPath !== null
        && is_file($quarantinedPath)
        && !file_exists($storedPath)
        && !rename($quarantinedPath, $storedPath)
    ) {
        error_log('Gagal memulihkan file PDF setelah operasi penghapusan arsip gagal.');
    }

    error_log('Gagal menghapus arsip PDF patroli: ' . $error->getMessage());
    respond(503, [
        'success' => false,
        'message' => $error instanceof mysqli_sql_exception
            ? 'Arsip PDF belum dapat dihapus. Pastikan database arsip PDF tersedia.'
            : 'Arsip PDF belum berhasil dihapus. Coba lagi.'
    ]);
}
?>
