UPDATE `settings` SET `currency` = 'NPR' WHERE `id` = 1 AND (`currency` IS NULL OR `currency` = 'EUR');
UPDATE `settings` SET `business_branch` = 'TINKUNE' WHERE `id` = 1 AND (`business_branch` IS NULL OR TRIM(`business_branch`) = '');
