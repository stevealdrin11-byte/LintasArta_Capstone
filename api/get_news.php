<?php
header('Content-Type: application/json');
require_once __DIR__ . '/../config/config.php';

$response = ['success' => false, 'data' => []];

$query = "SELECT * FROM news ORDER BY created_at DESC";
$result = $conn->query($query);

if ($result) {
    $newsList = [];
    while ($row = $result->fetch_assoc()) {
        $newsList[] = $row;
    }
    $response['success'] = true;
    $response['data'] = $newsList;
}

echo json_encode($response);
$conn->close();
?>