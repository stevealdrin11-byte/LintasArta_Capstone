<?php
require_once __DIR__ . '/../includes/auth.php';
requireRoles(['Admin']);
require_once __DIR__ . '/../config/config.php';

$id = $_POST['id'] ?? '';

if (!empty($id)) {
    $stmt = $conn->prepare("DELETE FROM portfolio WHERE id=?");
    $stmt->bind_param("i", $id);
    if ($stmt->execute()) {
        echo json_encode(['success' => true, 'message' => 'Portofolio berhasil dihapus.']);
    } else {
        echo json_encode(['success' => false, 'message' => 'Gagal menghapus data.']);
    }
    $stmt->close();
} else {
    echo json_encode(['success' => false, 'message' => 'ID tidak valid.']);
}
$conn->close();
?>