<?php
function getPatrolPublicationApproval(mysqli $connection): bool
{
    $result = $connection->query(
        'SELECT is_approved FROM patrol_publication_settings WHERE id = 1'
    );
    $settings = $result->fetch_assoc();

    return $settings !== null && (bool) $settings['is_approved'];
}
?>
