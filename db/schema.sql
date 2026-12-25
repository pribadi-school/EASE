-- EASE exam app schema. Import into an empty database (phpMyAdmin → Import).

SET NAMES utf8mb4;

SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE `attendance` (
	`id` int AUTO_INCREMENT NOT NULL,
	`report_id` int NOT NULL,
	`student_id` int NOT NULL,
	`status` enum('present','absent'),
	`reason` enum('sick','permission','no_info','other'),
	`note` varchar(500),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `attendance_id` PRIMARY KEY(`id`),
	CONSTRAINT `attendance_report_student` UNIQUE(`report_id`,`student_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `audit_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`actor_role` enum('admin','supervisor','student','system') NOT NULL,
	`actor_id` int,
	`action` varchar(64) NOT NULL,
	`entity` varchar(64) NOT NULL,
	`entity_id` int,
	`ip` varchar(64),
	`user_agent` varchar(300),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `audit_log_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `cheating_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reporter_student_id` int NOT NULL,
	`session_id` int,
	`room_id` int,
	`subject_id` int,
	`exam_date` date NOT NULL,
	`description` text NOT NULL,
	`evidence_file_id` int,
	`status` enum('new','reviewed','resolved') NOT NULL DEFAULT 'new',
	`admin_notes` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `cheating_reports_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `exam_days` (
	`id` int AUTO_INCREMENT NOT NULL,
	`period_id` int NOT NULL,
	`date` date NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `exam_days_id` PRIMARY KEY(`id`),
	CONSTRAINT `exam_days_date` UNIQUE(`date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `exam_periods` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(100) NOT NULL,
	`semester` tinyint NOT NULL,
	`academic_year` varchar(20) NOT NULL,
	`start_date` date NOT NULL,
	`end_date` date NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `exam_periods_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `exam_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`session_id` int NOT NULL,
	`room_id` int NOT NULL,
	`supervisor_id` int NOT NULL,
	`status` enum('draft','submitted') NOT NULL DEFAULT 'draft',
	`actual_start` time,
	`actual_end` time,
	`checklist` text,
	`notes` text,
	`signature_file_id` int,
	`version` int NOT NULL DEFAULT 1,
	`submitted_at` datetime,
	`unlocked_at` datetime,
	`unlocked_count` int NOT NULL DEFAULT 0,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `exam_reports_id` PRIMARY KEY(`id`),
	CONSTRAINT `reports_session_room` UNIQUE(`session_id`,`room_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `exam_rules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`subject_id` int NOT NULL,
	`rules` text NOT NULL,
	`allowed_materials` text NOT NULL,
	`duration_minutes` smallint,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `exam_rules_id` PRIMARY KEY(`id`),
	CONSTRAINT `exam_rules_subject` UNIQUE(`subject_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `files` (
	`id` int AUTO_INCREMENT NOT NULL,
	`kind` enum('signature','evidence','logo') NOT NULL,
	`mime` varchar(100) NOT NULL,
	`size` int NOT NULL,
	`sha256` varchar(64) NOT NULL,
	`data` mediumblob NOT NULL,
	`created_by_role` enum('admin','supervisor','student') NOT NULL,
	`created_by_id` int,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `files_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `pointers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`subject_id` int NOT NULL,
	`drive_url` varchar(500) NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `pointers_id` PRIMARY KEY(`id`),
	CONSTRAINT `pointers_subject` UNIQUE(`subject_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `rooms` (
	`id` int AUTO_INCREMENT NOT NULL,
	`period_id` int NOT NULL,
	`number` smallint NOT NULL,
	`name` varchar(100) NOT NULL,
	`capacity` smallint NOT NULL,
	`homeroom_class` varchar(10) NOT NULL,
	`gender` enum('PUTRI','PUTRA') NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `rooms_id` PRIMARY KEY(`id`),
	CONSTRAINT `rooms_period_number` UNIQUE(`period_id`,`number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`day_id` int NOT NULL,
	`number` tinyint NOT NULL,
	`default_start` time NOT NULL,
	`default_end` time NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `sessions_day_number` UNIQUE(`day_id`,`number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `settings` (
	`key` varchar(64) NOT NULL,
	`value` text NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `settings_key` PRIMARY KEY(`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `students` (
	`id` int AUTO_INCREMENT NOT NULL,
	`nis` varchar(20) NOT NULL,
	`name` varchar(150) NOT NULL,
	`email` varchar(190),
	`level` enum('SMP','SMA') NOT NULL,
	`grade` tinyint NOT NULL,
	`class_name` varchar(10) NOT NULL,
	`room_id` int,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `students_id` PRIMARY KEY(`id`),
	CONSTRAINT `students_nis` UNIQUE(`nis`),
	CONSTRAINT `students_email` UNIQUE(`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `subjects` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(100) NOT NULL,
	`level` enum('SMP','SMA'),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `subjects_id` PRIMARY KEY(`id`),
	CONSTRAINT `subjects_name` UNIQUE(`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `supervisor_assignments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`session_id` int NOT NULL,
	`room_id` int NOT NULL,
	`supervisor_id` int NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `supervisor_assignments_id` PRIMARY KEY(`id`),
	CONSTRAINT `assign_session_room` UNIQUE(`session_id`,`room_id`),
	CONSTRAINT `assign_session_supervisor` UNIQUE(`session_id`,`supervisor_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `supervisors` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(150) NOT NULL,
	`gender` enum('F','M') NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `supervisors_id` PRIMARY KEY(`id`),
	CONSTRAINT `supervisors_name` UNIQUE(`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `timetable_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`session_id` int NOT NULL,
	`grade` tinyint NOT NULL,
	`subject_id` int NOT NULL,
	`start_time` time NOT NULL,
	`end_time` time NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `timetable_entries_id` PRIMARY KEY(`id`),
	CONSTRAINT `timetable_session_grade` UNIQUE(`session_id`,`grade`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `attendance` ADD CONSTRAINT `attendance_report_id_exam_reports_id_fk` FOREIGN KEY (`report_id`) REFERENCES `exam_reports`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `attendance` ADD CONSTRAINT `attendance_student_id_students_id_fk` FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `cheating_reports` ADD CONSTRAINT `cheating_reports_reporter_student_id_students_id_fk` FOREIGN KEY (`reporter_student_id`) REFERENCES `students`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `cheating_reports` ADD CONSTRAINT `cheating_reports_session_id_sessions_id_fk` FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `cheating_reports` ADD CONSTRAINT `cheating_reports_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `cheating_reports` ADD CONSTRAINT `cheating_reports_subject_id_subjects_id_fk` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `cheating_reports` ADD CONSTRAINT `cheating_reports_evidence_file_id_files_id_fk` FOREIGN KEY (`evidence_file_id`) REFERENCES `files`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `exam_days` ADD CONSTRAINT `exam_days_period_id_exam_periods_id_fk` FOREIGN KEY (`period_id`) REFERENCES `exam_periods`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `exam_reports` ADD CONSTRAINT `exam_reports_session_id_sessions_id_fk` FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `exam_reports` ADD CONSTRAINT `exam_reports_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `exam_reports` ADD CONSTRAINT `exam_reports_supervisor_id_supervisors_id_fk` FOREIGN KEY (`supervisor_id`) REFERENCES `supervisors`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `exam_reports` ADD CONSTRAINT `exam_reports_signature_file_id_files_id_fk` FOREIGN KEY (`signature_file_id`) REFERENCES `files`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `exam_rules` ADD CONSTRAINT `exam_rules_subject_id_subjects_id_fk` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `pointers` ADD CONSTRAINT `pointers_subject_id_subjects_id_fk` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `rooms` ADD CONSTRAINT `rooms_period_id_exam_periods_id_fk` FOREIGN KEY (`period_id`) REFERENCES `exam_periods`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_day_id_exam_days_id_fk` FOREIGN KEY (`day_id`) REFERENCES `exam_days`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `students` ADD CONSTRAINT `students_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `supervisor_assignments` ADD CONSTRAINT `supervisor_assignments_session_id_sessions_id_fk` FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `supervisor_assignments` ADD CONSTRAINT `supervisor_assignments_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `supervisor_assignments` ADD CONSTRAINT `supervisor_assignments_supervisor_id_supervisors_id_fk` FOREIGN KEY (`supervisor_id`) REFERENCES `supervisors`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `timetable_entries` ADD CONSTRAINT `timetable_entries_session_id_sessions_id_fk` FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `timetable_entries` ADD CONSTRAINT `timetable_entries_subject_id_subjects_id_fk` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE no action ON UPDATE no action;
CREATE INDEX `attendance_student` ON `attendance` (`student_id`);
CREATE INDEX `audit_entity` ON `audit_log` (`entity`,`entity_id`);
CREATE INDEX `students_room` ON `students` (`room_id`);
ALTER TABLE `exam_reports` ADD `last_save_id` varchar(40);
ALTER TABLE `exam_reports` ADD `snapshot` text;
ALTER TABLE `exam_rules` ADD `prohibited_materials` text;
ALTER TABLE `exam_rules` ADD `exam_code` varchar(100);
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `corridor_duties` ADD CONSTRAINT `corridor_duties_session_id_sessions_id_fk` FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `corridor_duties` ADD CONSTRAINT `corridor_duties_supervisor_id_supervisors_id_fk` FOREIGN KEY (`supervisor_id`) REFERENCES `supervisors`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `students` ADD `deleted_at` datetime;
ALTER TABLE `supervisors` ADD `deleted_at` datetime;
CREATE TABLE `admin_users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`email` varchar(190) NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `admin_users_id` PRIMARY KEY(`id`),
	CONSTRAINT `admin_users_email` UNIQUE(`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `supervisors` ADD `email` varchar(190);
ALTER TABLE `supervisors` ADD CONSTRAINT `supervisors_email` UNIQUE(`email`);

SET FOREIGN_KEY_CHECKS = 1;

