<?php
header('Content-Type: application/json');
require_once __DIR__ . '/../config/config.php'; // Pastikan file koneksi database Anda sudah benar

$query = "SELECT * FROM portfolio ORDER BY created_at DESC";
$result = $conn->query($query);

$data = [];
if ($result && $result->num_rows > 0) {
    while ($row = $result->fetch_assoc()) {
        $data[] = $row;
    }
    echo json_encode(['success' => true, 'data' => $data]);
} else {
    echo json_encode(['success' => true, 'data' => []]);
}
$conn->close();
?>