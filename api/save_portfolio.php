<?php
error_reporting(E_ALL);
ini_set('display_errors', 1);
require_once __DIR__ . '/../includes/auth.php';
requireRoles(['Admin']);

require_once __DIR__ . '/../config/config.php';

if (!$conn) {
    echo json_encode(['success' => false, 'message' => 'Koneksi database gagal.']);
    exit();
}

$id = $_POST['id'] ?? '';
$title = $_POST['title'] ?? '';
$category = $_POST['category'] ?? '';
$location = $_POST['location'] ?? '';
$summary = $_POST['summary'] ?? '';
$image_url = $_POST['old_image'] ?? $_POST['image_url'] ?? '';

if (trim($title) === '' || trim($location) === '' || trim($summary) === '') {
    echo json_encode(['success' => false, 'message' => 'Judul, lokasi, dan ringkasan wajib diisi.']);
    exit();
}

// Penanganan upload file gambar baru jika ada
if (isset($_FILES['image_file']) && $_FILES['image_file']['error'] === UPLOAD_ERR_OK) {
    $uploadDirectory = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads';
    if (!is_dir($uploadDirectory)) {
        mkdir($uploadDirectory, 0755, true);
    }
    $allowedTypes = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    $fileInfo = finfo_open(FILEINFO_MIME_TYPE);
    $mimeType = finfo_file($fileInfo, $_FILES['image_file']['tmp_name']);
    finfo_close($fileInfo);
    if (!isset($allowedTypes[$mimeType]) || $_FILES['image_file']['size'] > 5 * 1024 * 1024) {
        echo json_encode(['success' => false, 'message' => 'Unggah gambar JPG, PNG, atau WebP maksimal 5 MB.']);
        exit();
    }
    $fileName = md5(time() . $_FILES['image_file']['name'] . random_bytes(8)) . '.' . $allowedTypes[$mimeType];
    $uploadFile = $uploadDirectory . DIRECTORY_SEPARATOR . $fileName;
    if (move_uploaded_file($_FILES['image_file']['tmp_name'], $uploadFile)) {
        $image_url = 'uploads/' . $fileName;
    }
}

if (!empty($id)) {
    // Proses Update Data
    $stmt = $conn->prepare("UPDATE portfolio SET title=?, category=?, location=?, summary=?, image_url=? WHERE id=?");
    if ($stmt) {
        $stmt->bind_param("sssssi", $title, $category, $location, $summary, $image_url, $id);
    } else {
        echo json_encode(['success' => false, 'message' => 'Gagal menyiapkan query update: ' . $conn->error]);
        exit();
    }
} else {
    // Proses Tambah Data Baru (Insert)
    $stmt = $conn->prepare("INSERT INTO portfolio (title, category, location, summary, image_url) VALUES (?, ?, ?, ?, ?)");
    if ($stmt) {
        $stmt->bind_param("sssss", $title, $category, $location, $summary, $image_url);
    } else {
        echo json_encode(['success' => false, 'message' => 'Gagal menyiapkan query insert: ' . $conn->error]);
        exit();
    }
}

if ($stmt->execute()) {
    echo json_encode(['success' => true, 'message' => 'Proyek portofolio berhasil disimpan ke database!']);
} else {
    echo json_encode(['success' => false, 'message' => 'Gagal mengeksekusi database: ' . $stmt->error]);
}

$stmt->close();
$conn->close();
?>