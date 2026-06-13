ALTER TABLE `tracking_logs` ADD COLUMN `created_by` text REFERENCES `users`(`id`);
