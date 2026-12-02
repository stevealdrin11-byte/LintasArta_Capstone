<?php
if (!defined('PATROL_PHOTO_STORAGE_DIR')) {
    define(
        'PATROL_PHOTO_STORAGE_DIR',
        dirname(__DIR__, 3)
            . DIRECTORY_SEPARATOR
            . basename(dirname(__DIR__))
            . '-private'
            . DIRECTORY_SEPARATOR
            . 'patrol-photos'
    );
}
?>
