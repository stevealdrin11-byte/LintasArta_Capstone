USE capstone_lintasarta;

ALTER TABLE users
    MODIFY role ENUM('Admin', 'Pimpinan', 'Teknisi') NOT NULL DEFAULT 'Admin',
    ADD COLUMN id_teknisi INT NULL AFTER role,
    ADD UNIQUE KEY uq_users_id_teknisi (id_teknisi);
