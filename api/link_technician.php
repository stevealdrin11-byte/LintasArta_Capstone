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

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    respond(405, ['success' => false, 'message' => 'Metode permintaan tidak diizinkan.']);
}

$userId = filter_var($_POST['user_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
$technicianId = filter_var($_POST['id_teknisi'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
if ($userId === false || $technicianId === false) {
    respond(400, ['success' => false, 'message' => 'Akun atau ID teknisi tidak valid.']);
}

try {
    require __DIR__ . '/../config/config_patroli.php';
    $technicianCheck = $patrolConn->prepare(
        'SELECT 1 FROM laporan_patroli WHERE id_teknisi = ? LIMIT 1'
    );
    $technicianCheck->bind_param('i', $technicianId);
    $technicianCheck->execute();
    $technicianExists = $technicianCheck->get_result()->num_rows > 0;
    $technicianCheck->close();
    if (!$technicianExists) {
        respond(404, ['success' => false, 'message' => 'ID teknisi tidak ditemukan pada data patroli.']);
    }

    require __DIR__ . '/../config/config.php';
    $accountCheck = $conn->prepare('SELECT role FROM users WHERE id = ?');
    $accountCheck->bind_param('i', $userId);
    $accountCheck->execute();
    $account = $accountCheck->get_result()->fetch_assoc();
    $accountCheck->close();
    if (!$account) {
        respond(404, ['success' => false, 'message' => 'Akun website tidak ditemukan.']);
    }
    if ($account['role'] !== 'Teknisi') {
        respond(409, ['success' => false, 'message' => 'Pemetaan hanya berlaku untuk akun berperan Teknisi.']);
    }

    $linkStatement = $conn->prepare('UPDATE users SET id_teknisi = ? WHERE id = ?');
    $linkStatement->bind_param('ii', $technicianId, $userId);
    $linkStatement->execute();
    $linkStatement->close();

    respond(200, ['success' => true, 'message' => 'Akun berhasil ditautkan ke data teknisi.']);
} catch (mysqli_sql_exception $error) {
    if ($error->getCode() === 1062) {
        respond(409, ['success' => false, 'message' => 'Data teknisi tersebut sudah ditautkan ke akun lain.']);
    }
    error_log('Gagal menautkan akun teknisi: ' . $error->getMessage());
    respond(503, ['success' => false, 'message' => 'Akun belum dapat ditautkan ke data teknisi.']);
}
?>
