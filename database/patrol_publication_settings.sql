USE capstone_lintasarta;

CREATE TABLE IF NOT EXISTS patrol_publication_settings (
    id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
    is_approved TINYINT(1) NOT NULL DEFAULT 0,
    updated_by INT NULL,
    updated_at DATETIME NULL
);

INSERT IGNORE INTO patrol_publication_settings (id, is_approved)
VALUES (1, 0);
