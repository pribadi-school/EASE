CREATE TABLE `corridor_duties` (
	`id` int AUTO_INCREMENT NOT NULL,
	`session_id` int NOT NULL,
	`gender` enum('F','M') NOT NULL,
	`supervisor_id` int NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `corridor_duties_id` PRIMARY KEY(`id`),
	CONSTRAINT `corridor_session_gender` UNIQUE(`session_id`,`gender`),
	CONSTRAINT `corridor_session_supervisor` UNIQUE(`session_id`,`supervisor_id`)
);
--> statement-breakpoint
ALTER TABLE `corridor_duties` ADD CONSTRAINT `corridor_duties_session_id_sessions_id_fk` FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `corridor_duties` ADD CONSTRAINT `corridor_duties_supervisor_id_supervisors_id_fk` FOREIGN KEY (`supervisor_id`) REFERENCES `supervisors`(`id`) ON DELETE no action ON UPDATE no action;