<?php
if (!defined('PATROL_PDF_STORAGE_DIR')) {
    define(
        'PATROL_PDF_STORAGE_DIR',
        dirname(__DIR__, 3)
            . DIRECTORY_SEPARATOR
            . basename(dirname(__DIR__))
            . '-private'
            . DIRECTORY_SEPARATOR
            . 'patrol-pdfs'
    );
}
?>
