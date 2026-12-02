<?php
header('Content-Type: application/json');
require_once __DIR__ . '/../config/config.php';

$data = json_decode(file_get_contents("php://input"), true);

$nama = $data['nama'] ?? '';
$nip = $data['nip'] ?? '';
$password = $data['password'] ?? '';
$role = $data['role'] ?? 'Admin';
$status = 'pending'; // Status awal menunggu acc pimpinan

if (trim($nama) === '' || trim($nip) === '' || trim($password) === '') {
    echo json_encode(['success' => false, 'message' => 'Nama, Email/NIP, dan kata sandi wajib diisi.']);
    exit();
}

if (!in_array($role, ['Admin', 'Pimpinan'], true)) {
    echo json_encode(['success' => false, 'message' => 'Peran tidak valid.']);
    exit();
}

// Cek apakah NIP/email sudah terdaftar
$check = $conn->prepare("SELECT id FROM users WHERE nip = ?");
$check->bind_param("s", $nip);
$check->execute();
$check->store_result();

if ($check->num_rows > 0) {
    echo json_encode(['success' => false, 'message' => 'Email atau NIP sudah terdaftar!']);
    exit();
}
$check->close();

$passwordHash = password_hash($password, PASSWORD_DEFAULT);

$stmt = $conn->prepare("INSERT INTO users (nama, nip, password, role, status) VALUES (?, ?, ?, ?, ?)");
$stmt->bind_param("sssss", $nama, $nip, $passwordHash, $role, $status);

if ($stmt->execute()) {
    echo json_encode(['success' => true, 'message' => 'Pendaftaran berhasil! Akun Anda sedang menunggu persetujuan dari Pimpinan.']);
} else {
    echo json_encode(['success' => false, 'message' => 'Gagal mendaftarkan akun.']);
}

$stmt->close();
$conn->close();
?>