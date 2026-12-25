CREATE TABLE `admin_users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`email` varchar(190) NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `admin_users_id` PRIMARY KEY(`id`),
	CONSTRAINT `admin_users_email` UNIQUE(`email`)
);
--> statement-breakpoint
ALTER TABLE `supervisors` ADD `email` varchar(190);--> statement-breakpoint
ALTER TABLE `supervisors` ADD CONSTRAINT `supervisors_email` UNIQUE(`email`);