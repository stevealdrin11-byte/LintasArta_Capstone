<?php
require_once __DIR__ . '/../includes/auth.php';
requireRoles(['Admin']);
require_once __DIR__ . '/../config/config.php';

// Ambil data ID dari request POST atau JSON fetch
$id = $_POST['id'] ?? null;

if (!$id) {
    $data = json_decode(file_get_contents("php://input"), true);
    $id = $data['id'] ?? null;
}

if ($id) {
    // Eksekusi penghapusan berita dari database
    $query = "DELETE FROM news WHERE id = ?";
    $stmt = $conn->prepare($query);
    $stmt->bind_param("i", $id);

    if ($stmt->execute()) {
        echo json_encode(['success' => true, 'message' => 'Berita berhasil dihapus!']);
    } else {
        echo json_encode(['success' => false, 'message' => 'Gagal menghapus berita dari database.']);
    }
} else {
    echo json_encode(['success' => false, 'message' => 'ID berita tidak valid atau tidak ditemukan.']);
}
?>