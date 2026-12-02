<?php
session_start();
header('Content-Type: application/json');

// Menutup pendaftaran bebas dari publik (Poin 3)
echo json_encode([
    'success' => false, 
    'message' => 'Pendaftaran publik ditutup. Pembuatan akun staf baru hanya dapat dilakukan melalui dashboard oleh Pimpinan yang berwenang.'
]);
exit;
?>