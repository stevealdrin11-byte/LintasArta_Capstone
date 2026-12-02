<?php
require_once __DIR__ . '/../includes/auth.php';
requireRoles(['Admin']);
require_once __DIR__ . '/../config/config.php';

// Ambil data dari form POST
$id = $_POST['id'] ?? null;
$title = $_POST['title'] ?? '';
$category = $_POST['category'] ?? '';
$summary = $_POST['summary'] ?? '';
$created_at = $_POST['created_at'] ?? date('Y-m-d');
$old_image = $_POST['old_image'] ?? '';

if (trim($title) === '' || trim($summary) === '') {
    echo json_encode(['success' => false, 'message' => 'Judul dan ringkasan berita wajib diisi.']);
    exit();
}

// Default: gunakan gambar lama yang sudah ada di database
$image_url = $old_image;

// Cek apakah user benar-benar mengunggah file gambar baru
if (isset($_FILES['image_file']) && $_FILES['image_file']['error'] === UPLOAD_ERR_OK) {
    $fileTmpPath = $_FILES['image_file']['tmp_name'];
    $fileName = $_FILES['image_file']['name'];
    $uploadDirectory = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads';
    
    // Buat folder uploads otomatis jika belum ada
    if (!is_dir($uploadDirectory)) {
        mkdir($uploadDirectory, 0777, true);
    }

    $allowedTypes = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    $fileInfo = finfo_open(FILEINFO_MIME_TYPE);
    $mimeType = finfo_file($fileInfo, $fileTmpPath);
    finfo_close($fileInfo);
    if (!isset($allowedTypes[$mimeType]) || $_FILES['image_file']['size'] > 5 * 1024 * 1024) {
        echo json_encode(['success' => false, 'message' => 'Unggah gambar JPG, PNG, atau WebP maksimal 5 MB.']);
        exit();
    }

    // Buat nama file unik untuk mencegah bentrok nama
    $newFileName = md5(time() . $fileName . random_bytes(8)) . '.' . $allowedTypes[$mimeType];
    $dest_path = $uploadDirectory . DIRECTORY_SEPARATOR . $newFileName;

    if (move_uploaded_file($fileTmpPath, $dest_path)) {
        $image_url = 'uploads/' . $newFileName;
    }
}

if (!empty($id)) {
    // PROSES UPDATE (EDIT BERITA)
    $stmt = $conn->prepare("UPDATE news SET title = ?, category = ?, summary = ?, image_url = ?, created_at = ? WHERE id = ?");
    $stmt->bind_param("sssssi", $title, $category, $summary, $image_url, $created_at, $id);
} else {
    // PROSES INSERT (TAMBAH BERITA BARU)
    // Jika tambah baru dan gambar kosong, berikan placeholder default
    if (empty($image_url)) {
        $image_url = 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=600&q=80';
    }
    
    $stmt = $conn->prepare("INSERT INTO news (title, category, summary, image_url, created_at) VALUES (?, ?, ?, ?, ?)");
    $stmt->bind_param("sssss", $title, $category, $summary, $image_url, $created_at);
}

if ($stmt->execute()) {
    echo json_encode(['success' => true, 'message' => 'Berita berhasil disimpan!']);
} else {
    echo json_encode(['success' => false, 'message' => 'Gagal menyimpan ke database: ' . $stmt->error]);
}
?>