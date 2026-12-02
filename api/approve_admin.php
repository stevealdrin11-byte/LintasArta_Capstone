<?php
require_once __DIR__ . '/../includes/auth.php';
requireRoles(['Pimpinan']);
require_once __DIR__ . '/../config/config.php';

$id = $_POST['id'] ?? '';

if (!empty($id)) {
    $account = $conn->prepare('SELECT role, id_teknisi FROM users WHERE id = ?');
    $account->bind_param('i', $id);
    $account->execute();
    $accountData = $account->get_result()->fetch_assoc();
    $account->close();

    if (!$accountData) {
        http_response_code(404);
        echo json_encode(['success' => false, 'message' => 'Akun tidak ditemukan.']);
        exit();
    }
    if ($accountData['role'] === 'Teknisi' && empty($accountData['id_teknisi'])) {
        http_response_code(409);
        echo json_encode(['success' => false, 'message' => 'Tautkan akun ke data teknisi sebelum menyetujuinya.']);
        exit();
    }

    $stmt = $conn->prepare("UPDATE users SET status='approved' WHERE id=?");
    $stmt->bind_param("i", $id);
    if ($stmt->execute()) {
        echo json_encode(['success' => true, 'message' => 'Akun berhasil disetujui (acc)!']);
    } else {
        echo json_encode(['success' => false, 'message' => 'Gagal menyetujui akun.']);
    }
    $stmt->close();
} else {
    echo json_encode(['success' => false, 'message' => 'ID tidak valid.']);
}
$conn->close();
?>