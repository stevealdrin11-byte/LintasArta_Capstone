<?php
session_start();
header('Content-Type: application/json');
require_once __DIR__ . '/../config/config.php';

$data = json_decode(file_get_contents("php://input"), true);

$nip = $data['nip'] ?? '';
$password = $data['password'] ?? '';
$selected_role = $data['role'] ?? ''; // Role yang dipilih di form login

if (!is_string($selected_role) || !in_array(strtolower($selected_role), ['admin', 'pimpinan'], true)) {
    echo json_encode(['success' => false, 'message' => 'Peran login tidak valid.']);
    exit();
}

$stmt = $conn->prepare("SELECT id, nama, nip, password, role, status, id_teknisi FROM users WHERE nip = ?");
$stmt->bind_param("s", $nip);
$stmt->execute();
$result = $stmt->get_result();

if ($row = $result->fetch_assoc()) {
    // 1. Cek apakah akun sudah disetujui (acc) oleh pimpinan
    if ($row['status'] !== 'approved') {
        echo json_encode(['success' => false, 'message' => 'Akun Anda belum disetujui (acc) oleh Pimpinan. Silakan tunggu persetujuan.']);
        exit();
    }

    // 2. Cek apakah Hak Akses Role yang dipilih sesuai dengan database (Case insensitive)
    if (strcasecmp($row['role'], $selected_role) !== 0) {
        echo json_encode(['success' => false, 'message' => 'Login Gagal: Hak akses role yang Anda pilih tidak sesuai dengan akun ini!']);
        exit();
    }

    // 3. Cek password dengan hash; dukungan akun lama tetap ada lalu diperbarui ke hash
    $passwordMatches = password_verify($password, $row['password'])
        || hash_equals((string) $row['password'], $password);

    if ($passwordMatches) {
        if (!password_get_info($row['password'])['algo']) {
            $passwordHash = password_hash($password, PASSWORD_DEFAULT);
            $upgrade = $conn->prepare("UPDATE users SET password = ? WHERE id = ?");
            $upgrade->bind_param("si", $passwordHash, $row['id']);
            $upgrade->execute();
            $upgrade->close();
        }
        session_regenerate_id(true);
        $_SESSION['user'] = [
            'id' => (int) $row['id'],
            'nama' => $row['nama'],
            'role' => $row['role'],
            'id_teknisi' => $row['id_teknisi'] === null ? null : (int) $row['id_teknisi']
        ];
        echo json_encode([
            'success' => true,
            'message' => 'Login berhasil',
            'user' => [
                'id' => $row['id'],
                'nama' => $row['nama'],
                'role' => $row['role']
            ]
        ]);
    } else {
        echo json_encode(['success' => false, 'message' => 'Kata sandi salah!']);
    }
} else {
    echo json_encode(['success' => false, 'message' => 'Akun tidak ditemukan!']);
}

$stmt->close();
$conn->close();
?>