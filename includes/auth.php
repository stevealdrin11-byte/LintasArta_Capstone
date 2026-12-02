<?php
function requireRoles(array $allowedRoles)
{
    if (session_status() !== PHP_SESSION_ACTIVE) {
        session_start();
    }

    header('Content-Type: application/json; charset=utf-8');
    $user = $_SESSION['user'] ?? null;
    if (!$user) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Silakan login untuk melanjutkan.']);
        exit();
    }

    $role = strtolower($user['role'] ?? '');
    $allowed = array_map('strtolower', $allowedRoles);
    if (!in_array($role, $allowed, true)) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Anda tidak memiliki izin untuk tindakan ini.']);
        exit();
    }

    return $user;
}
?>
