<?php
require_once __DIR__ . '/../includes/auth.php';
$currentUser = requireRoles(['Pimpinan']);
require_once __DIR__ . '/../config/config.php';

// Ambil data ID dari request POST (mendukung x-www-form-urlencoded maupun JSON fetch)
$id = $_POST['id'] ?? null;

if (!$id) {
    $data = json_decode(file_get_contents("php://input"), true);
    $id = $data['id'] ?? null;
}

if ((int) $id === (int) $currentUser['id']) {
    http_response_code(409);
    echo json_encode(['success' => false, 'message' => 'Anda tidak dapat menghapus akun yang sedang digunakan.']);
    exit();
}

if ($id) {
    // Pastikan variabel koneksi dari config.php sesuai (misalnya $conn atau $koneksi)
    // Di sini diasumsikan menggunakan $conn, silakan sesuaikan jika nama variabel koneksi Anda berbeda
    $query = "DELETE FROM users WHERE id = ?";
    $stmt = $conn->prepare($query);
    $stmt->bind_param("i", $id);

    if ($stmt->execute()) {
        if ($stmt->affected_rows === 0) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Akun tidak ditemukan.']);
        } else {
            echo json_encode(['success' => true, 'message' => 'Akun staf berhasil dihapus!']);
        }
    } else {
        echo json_encode(['success' => false, 'message' => 'Gagal menghapus akun dari database.']);
    }
} else {
    echo json_encode(['success' => false, 'message' => 'ID tidak valid atau tidak ditemukan.']);
}
?>