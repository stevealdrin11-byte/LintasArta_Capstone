<?php
require_once __DIR__ . '/../includes/auth.php';
$currentUser = requireRoles(['Admin', 'Pimpinan']);
require_once __DIR__ . '/../config/config.php';

$stmt = $conn->prepare(
    'SELECT id, nama, nip, role, id_teknisi, status, created_at, (id = ?) AS is_current_user
     FROM users
     ORDER BY created_at DESC'
);
$currentUserId = (int) $currentUser['id'];
$stmt->bind_param('i', $currentUserId);
$stmt->execute();
$result = $stmt->get_result();

$data = [];
if ($result && $result->num_rows > 0) {
    while ($row = $result->fetch_assoc()) {
        $data[] = $row;
    }
    echo json_encode(['success' => true, 'data' => $data]);
} else {
    echo json_encode(['success' => true, 'data' => []]);
}
$stmt->close();
$conn->close();
?>