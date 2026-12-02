USE capstone_lintasarta;

CREATE TABLE IF NOT EXISTS patrol_pdf_archives (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    original_filename VARCHAR(255) NOT NULL,
    filename CHAR(36) NOT NULL,
    sha256 CHAR(64) NOT NULL,
    report_date DATE NOT NULL COMMENT 'Server date when the PDF was archived',
    uploaded_by INT NOT NULL,
    uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_patrol_pdf_archives_filename (filename),
    UNIQUE KEY uq_patrol_pdf_archives_sha256 (sha256),
    KEY idx_patrol_pdf_archives_report_date (report_date),
    KEY idx_patrol_pdf_archives_uploaded_at (uploaded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
