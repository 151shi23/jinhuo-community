import { pgTable, serial, varchar, text, integer, boolean, timestamp, index, unique, numeric, jsonb, foreignKey, date, check, bigint, real, smallint, uniqueIndex, primaryKey } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const tasks = pgTable("tasks", {
	id: serial().primaryKey().notNull(),
	title: varchar({ length: 255 }).notNull(),
	description: text().notNull(),
	reward: integer().notNull(),
	aiPrompt: text("ai_prompt").notNull(),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
});

export const taskSubmissions = pgTable("task_submissions", {
	id: serial().primaryKey().notNull(),
	taskId: integer("task_id").notNull(),
	userId: integer("user_id").notNull(),
	images: text().array().notNull(),
	status: varchar({ length: 20 }).default('pending').notNull(),
	aiReviewResult: text("ai_review_result"),
	aiReviewReason: text("ai_review_reason"),
	reviewedAt: timestamp("reviewed_at", { mode: 'string' }),
	reviewedBy: varchar("reviewed_by", { length: 20 }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_task_submissions_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_task_submissions_task_id").using("btree", table.taskId.asc().nullsLast().op("int4_ops")),
	index("idx_task_submissions_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const userTaskFailures = pgTable("user_task_failures", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	taskId: integer("task_id").notNull(),
	failureCount: integer("failure_count").default(1),
	isBanned: boolean("is_banned").default(false),
	lastFailureAt: timestamp("last_failure_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_user_task_failures_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("user_task_failures_user_id_task_id_key").on(table.userId, table.taskId),
]);

export const news = pgTable("news", {
	id: serial().primaryKey().notNull(),
	title: varchar({ length: 255 }).notNull(),
	content: text().notNull(),
	contentType: varchar("content_type", { length: 20 }).default('markdown'),
	imageKeys: text("image_keys").array(),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_news_created_at").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
]);

export const comments = pgTable("comments", {
	id: serial().primaryKey().notNull(),
	newsId: integer("news_id").notNull(),
	userId: integer("user_id").notNull(),
	content: text().notNull(),
	status: varchar({ length: 20 }).default('approved'),
	aiReviewResult: text("ai_review_result"),
	aiReviewReason: text("ai_review_reason"),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_comments_news_id").using("btree", table.newsId.asc().nullsLast().op("int4_ops")),
	index("idx_comments_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_comments_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const commentViolations = pgTable("comment_violations", {
	id: serial().primaryKey().notNull(),
	newsId: integer("news_id").notNull(),
	userId: integer("user_id").notNull(),
	commentContent: text("comment_content").notNull(),
	violationReason: text("violation_reason").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_comment_violations_news_id").using("btree", table.newsId.asc().nullsLast().op("int4_ops")),
	index("idx_comment_violations_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const mcTasks = pgTable("mc_tasks", {
	id: serial().primaryKey().notNull(),
	modId: varchar("mod_id", { length: 100 }).notNull(),
	taskKey: varchar("task_key", { length: 100 }).notNull(),
	title: varchar({ length: 100 }).notNull(),
	description: text(),
	taskType: varchar("task_type", { length: 20 }).default('custom').notNull(),
	targetType: varchar("target_type", { length: 100 }),
	targetCount: integer("target_count").default(1),
	rewardFireCoins: integer("reward_fire_coins").default(0),
	rewardPoints: integer("reward_points").default(0),
	rewardBadge: varchar("reward_badge", { length: 50 }),
	icon: varchar({ length: 20 }).default('🎮'),
	isActive: integer("is_active").default(1),
	isRepeatable: integer("is_repeatable").default(0),
	maxCompletions: integer("max_completions").default(1),
	metadata: text(),
	createdBy: integer("created_by"),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_mc_tasks_is_active").using("btree", table.isActive.asc().nullsLast().op("int4_ops")),
	index("idx_mc_tasks_mod_id").using("btree", table.modId.asc().nullsLast().op("text_ops")),
	unique("mc_tasks_mod_id_task_key_key").on(table.modId, table.taskKey),
]);

export const mcBindings = pgTable("mc_bindings", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	mcUuid: varchar("mc_uuid", { length: 36 }),
	mcUsername: varchar("mc_username", { length: 16 }),
	mcToken: varchar("mc_token", { length: 64 }).notNull(),
	isActive: integer("is_active").default(1),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	lastUsedAt: timestamp("last_used_at", { mode: 'string' }),
	bindToken: varchar("bind_token", { length: 64 }),
}, (table) => [
	index("idx_mc_bindings_bind").using("btree", table.bindToken.asc().nullsLast().op("text_ops")),
	index("idx_mc_bindings_mc_token").using("btree", table.mcToken.asc().nullsLast().op("text_ops")),
	index("idx_mc_bindings_token").using("btree", table.mcToken.asc().nullsLast().op("text_ops")),
	index("idx_mc_bindings_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("mc_bindings_mc_token_key").on(table.mcToken),
]);

export const userVideoAccounts = pgTable("user_video_accounts", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	platform: varchar({ length: 20 }).notNull(),
	platformUid: varchar("platform_uid", { length: 100 }).notNull(),
	platformUsername: varchar("platform_username", { length: 100 }),
	platformAvatar: text("platform_avatar"),
	platformBio: text("platform_bio"),
	platformFansCount: integer("platform_fans_count").default(0),
	platformFollowCount: integer("platform_follow_count").default(0),
	platformLikeCount: integer("platform_like_count").default(0),
	platformVideoCount: integer("platform_video_count").default(0),
	isVisible: integer("is_visible").default(1),
	lastSyncedAt: timestamp("last_synced_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_video_accounts_platform").using("btree", table.platform.asc().nullsLast().op("text_ops")),
	index("idx_video_accounts_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("user_video_accounts_user_id_platform_key").on(table.userId, table.platform),
]);

export const submittedImageHashes = pgTable("submitted_image_hashes", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	imageHash: text("image_hash").notNull(),
	perceptualHash: text("perceptual_hash"),
	taskId: integer("task_id"),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_submitted_image_hashes_image_hash").using("btree", table.imageHash.asc().nullsLast().op("text_ops")),
	index("idx_submitted_image_hashes_perceptual_hash").using("btree", table.perceptualHash.asc().nullsLast().op("text_ops")),
	index("idx_submitted_image_hashes_task_id").using("btree", table.taskId.asc().nullsLast().op("int4_ops")),
	index("idx_submitted_image_hashes_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("submitted_image_hashes_user_id_image_hash_key").on(table.userId, table.imageHash),
]);

export const commentPenalties = pgTable("comment_penalties", {
	id: serial().primaryKey().notNull(),
	fromUserId: integer("from_user_id").notNull(),
	toUserId: integer("to_user_id").notNull(),
	commentId: integer("comment_id").notNull(),
	reason: text().notNull(),
	aiReviewResult: text("ai_review_result"),
	aiReviewReason: text("ai_review_reason"),
	additionalMinutes: integer("additional_minutes").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_comment_penalties_comment_id").using("btree", table.commentId.asc().nullsLast().op("int4_ops")),
	index("idx_comment_penalties_from_user_id").using("btree", table.fromUserId.asc().nullsLast().op("int4_ops")),
	index("idx_comment_penalties_to_user_id").using("btree", table.toUserId.asc().nullsLast().op("int4_ops")),
	unique("comment_penalties_from_user_id_to_user_id_key").on(table.fromUserId, table.toUserId),
]);

export const notificationSettings = pgTable("notification_settings", {
	id: serial().primaryKey().notNull(),
	notificationType: varchar("notification_type", { length: 50 }).notNull(),
	enabled: boolean().default(true),
	recipientEmails: text("recipient_emails").array().notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("notification_settings_notification_type_key").on(table.notificationType),
]);

export const adminNotificationSettings = pgTable("admin_notification_settings", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	email: varchar({ length: 255 }).notNull(),
	orderNotifications: boolean("order_notifications").default(true),
	taskReviewNotifications: boolean("task_review_notifications").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_admin_notification_settings_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("admin_notification_settings_user_id_key").on(table.userId),
]);

export const products = pgTable("products", {
	id: serial().primaryKey().notNull(),
	name: varchar({ length: 255 }).notNull(),
	description: text(),
	imageUrl: varchar("image_url", { length: 500 }),
	stock: integer().default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
	imageKey: varchar("image_key", { length: 500 }),
	points: integer().default(0).notNull(),
}, (table) => [
	index("idx_products_image_key").using("btree", table.imageKey.asc().nullsLast().op("text_ops")),
]);

export const verificationCodes = pgTable("verification_codes", {
	id: serial().primaryKey().notNull(),
	email: varchar({ length: 255 }).notNull(),
	code: varchar({ length: 6 }).notNull(),
	expiresAt: timestamp("expires_at", { mode: 'string' }).notNull(),
	used: boolean().default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_verification_codes_email_code").using("btree", table.email.asc().nullsLast().op("text_ops"), table.code.asc().nullsLast().op("text_ops")),
]);

export const orders = pgTable("orders", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	productId: integer("product_id").notNull(),
	productName: varchar("product_name", { length: 255 }).notNull(),
	productPrice: numeric("product_price", { precision: 10, scale:  2 }).notNull(),
	pointsUsed: integer("points_used").notNull(),
	status: varchar({ length: 20 }).default('pending').notNull(),
	remark: text(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	processedAt: timestamp("processed_at", { mode: 'string' }),
}, (table) => [
	index("idx_orders_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const rewards = pgTable("rewards", {
	id: serial().primaryKey().notNull(),
	periodType: varchar("period_type", { length: 20 }).notNull(),
	periodStart: timestamp("period_start", { mode: 'string' }).notNull(),
	periodEnd: timestamp("period_end", { mode: 'string' }).notNull(),
	rank: integer().notNull(),
	rewardType: varchar("reward_type", { length: 20 }).notNull(),
	rewardValue: text("reward_value").notNull(),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
});

export const rewardHistories = pgTable("reward_histories", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	rewardId: integer("reward_id").notNull(),
	periodType: varchar("period_type", { length: 20 }).notNull(),
	periodStart: timestamp("period_start", { mode: 'string' }).notNull(),
	periodEnd: timestamp("period_end", { mode: 'string' }).notNull(),
	rank: integer().notNull(),
	rewardType: varchar("reward_type", { length: 20 }).notNull(),
	rewardValue: text("reward_value").notNull(),
	pointsAwarded: integer("points_awarded").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
});

export const pointHistories = pgTable("point_histories", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	points: integer().notNull(),
	type: varchar({ length: 20 }).notNull(),
	reason: text(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_point_histories_type").using("btree", table.type.asc().nullsLast().op("text_ops")),
	index("idx_point_histories_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const announcements = pgTable("announcements", {
	id: serial().primaryKey().notNull(),
	title: varchar({ length: 255 }).notNull(),
	content: text().notNull(),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_announcements_created_at").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
]);

export const mcPlayerProgress = pgTable("mc_player_progress", {
	id: serial().primaryKey().notNull(),
	bindingId: integer("binding_id").notNull(),
	taskId: integer("task_id").notNull(),
	currentCount: integer("current_count").default(0),
	isCompleted: integer("is_completed").default(0),
	completedAt: timestamp("completed_at", { mode: 'string' }),
	isClaimed: integer("is_claimed").default(0),
	claimedAt: timestamp("claimed_at", { mode: 'string' }),
	completionData: text("completion_data"),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_mc_progress_binding").using("btree", table.bindingId.asc().nullsLast().op("int4_ops")),
	index("idx_mc_progress_completed").using("btree", table.isCompleted.asc().nullsLast().op("int4_ops"), table.isClaimed.asc().nullsLast().op("int4_ops")),
	index("idx_mc_progress_task").using("btree", table.taskId.asc().nullsLast().op("int4_ops")),
	unique("mc_player_progress_binding_id_task_id_key").on(table.bindingId, table.taskId),
]);

export const systemConfig = pgTable("system_config", {
	id: serial().primaryKey().notNull(),
	configKey: varchar("config_key", { length: 100 }).notNull(),
	configValue: text("config_value").notNull(),
	description: text(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_system_config_key").using("btree", table.configKey.asc().nullsLast().op("text_ops")),
	unique("system_config_config_key_key").on(table.configKey),
]);

export const captchaLogs = pgTable("captcha_logs", {
	id: serial().primaryKey().notNull(),
	email: varchar({ length: 255 }).notNull(),
	success: boolean().notNull(),
	captchaType: varchar("captcha_type", { length: 50 }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_captcha_logs_email").using("btree", table.email.asc().nullsLast().op("text_ops")),
]);

export const githubOauthSessions = pgTable("github_oauth_sessions", {
	id: serial().primaryKey().notNull(),
	state: varchar({ length: 255 }).notNull(),
	userId: integer("user_id"),
	githubData: jsonb("github_data"),
	expiresAt: timestamp("expires_at", { mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_github_oauth_sessions_expires_at").using("btree", table.expiresAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_github_oauth_sessions_state").using("btree", table.state.asc().nullsLast().op("text_ops")),
	index("idx_github_oauth_sessions_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("github_oauth_sessions_state_key").on(table.state),
]);

export const invitationCodes = pgTable("invitation_codes", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	code: varchar({ length: 20 }).notNull(),
	inviteCount: integer("invite_count").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_invitation_codes_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("invitation_codes_user_id_key").on(table.userId),
	unique("invitation_codes_code_key").on(table.code),
]);

export const invitationBindRecords = pgTable("invitation_bind_records", {
	id: serial().primaryKey().notNull(),
	inviterId: integer("inviter_id").notNull(),
	inviteeId: integer("invitee_id").notNull(),
	invitationCode: varchar("invitation_code", { length: 20 }).notNull(),
	bindTime: timestamp("bind_time", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_invitation_bind_records_invitee_id").using("btree", table.inviteeId.asc().nullsLast().op("int4_ops")),
	index("idx_invitation_bind_records_inviter_id").using("btree", table.inviterId.asc().nullsLast().op("int4_ops")),
	unique("invitation_bind_records_invitee_id_key").on(table.inviteeId),
]);

export const invitationMilestones = pgTable("invitation_milestones", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	inviteCount: integer("invite_count").notNull(),
	lotteryBonus: integer("lottery_bonus").default(0).notNull(),
	achievedAt: timestamp("achieved_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_invitation_milestones_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("invitation_milestones_user_id_invite_count_key").on(table.userId, table.inviteCount),
]);

export const userLotteryInfo = pgTable("user_lottery_info", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	lotteryTimes: integer("lottery_times").default(0).notNull(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_user_lottery_info_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("user_lottery_info_user_id_key").on(table.userId),
]);

export const lotteryRecords = pgTable("lottery_records", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	prize: varchar({ length: 100 }).notNull(),
	prizeAmount: integer("prize_amount").default(0).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_lottery_records_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const popups = pgTable("popups", {
	id: serial().primaryKey().notNull(),
	title: varchar({ length: 255 }).notNull(),
	content: text().notNull(),
	contentType: varchar("content_type", { length: 20 }).default('text'),
	type: varchar({ length: 20 }).default('info'),
	isActive: boolean("is_active").default(true),
	showOnce: boolean("show_once").default(false),
	startTime: timestamp("start_time", { mode: 'string' }),
	endTime: timestamp("end_time", { mode: 'string' }),
	priority: integer().default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
	createdBy: integer("created_by"),
}, (table) => [
	index("idx_popups_is_active").using("btree", table.isActive.asc().nullsLast().op("bool_ops")),
	index("idx_popups_priority").using("btree", table.priority.desc().nullsFirst().op("int4_ops")),
]);

export const popupViews = pgTable("popup_views", {
	id: serial().primaryKey().notNull(),
	popupId: integer("popup_id").notNull(),
	userId: integer("user_id").notNull(),
	viewedAt: timestamp("viewed_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_popup_views_popup_id").using("btree", table.popupId.asc().nullsLast().op("int4_ops")),
	index("idx_popup_views_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("popup_views_popup_id_user_id_key").on(table.popupId, table.userId),
]);

export const postComments = pgTable("post_comments", {
	id: serial().primaryKey().notNull(),
	postId: integer("post_id").notNull(),
	userId: integer("user_id").notNull(),
	content: text().notNull(),
	likes: integer().default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	foreignKey({
			columns: [table.postId],
			foreignColumns: [posts.id],
			name: "post_comments_post_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "post_comments_user_id_fkey"
		}).onDelete("cascade"),
]);

export const notifications = pgTable("notifications", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	type: varchar({ length: 20 }).notNull(),
	content: text().notNull(),
	postId: integer("post_id"),
	isRead: boolean("is_read").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_notifications_created_at").using("btree", table.createdAt.desc().nullsFirst().op("timestamp_ops")),
	index("idx_notifications_is_read").using("btree", table.isRead.asc().nullsLast().op("bool_ops")),
	index("idx_notifications_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const moderators = pgTable("moderators", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	userEmail: varchar("user_email", { length: 255 }).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	createdBy: integer("created_by").notNull(),
}, (table) => [
	index("idx_moderators_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("moderators_user_id_key").on(table.userId),
]);

export const banners = pgTable("banners", {
	id: serial().primaryKey().notNull(),
	title: varchar({ length: 200 }).notNull(),
	description: text(),
	imageUrl: varchar("image_url", { length: 500 }).notNull(),
	link: varchar({ length: 500 }),
	isActive: boolean("is_active").default(true),
	displayOrder: integer("display_order").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
});

export const music = pgTable("music", {
	id: serial().primaryKey().notNull(),
	title: varchar({ length: 255 }).notNull(),
	artist: varchar({ length: 255 }),
	fileKey: varchar("file_key", { length: 255 }).notNull(),
	coverImageKey: varchar("cover_image_key", { length: 255 }),
	duration: integer(),
	uploadedBy: integer("uploaded_by").notNull(),
	isActive: boolean("is_active").default(true),
	playCount: integer("play_count").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_music_is_active").using("btree", table.isActive.asc().nullsLast().op("bool_ops")),
	index("idx_music_uploaded_by").using("btree", table.uploadedBy.asc().nullsLast().op("int4_ops")),
	unique("music_file_key_key").on(table.fileKey),
]);

export const postImages = pgTable("post_images", {
	id: serial().primaryKey().notNull(),
	postId: integer("post_id").notNull(),
	imageKey: varchar("image_key", { length: 255 }).notNull(),
	imageUrl: text("image_url"),
	displayOrder: integer("display_order").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_post_images_display_order").using("btree", table.displayOrder.asc().nullsLast().op("int4_ops")),
	index("idx_post_images_post_id").using("btree", table.postId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.postId],
			foreignColumns: [posts.id],
			name: "post_images_post_id_fkey"
		}).onDelete("cascade"),
]);

export const postTips = pgTable("post_tips", {
	id: serial().primaryKey().notNull(),
	postId: integer("post_id").notNull(),
	tipperId: integer("tipper_id").notNull(),
	authorId: integer("author_id").notNull(),
	amount: numeric({ precision: 10, scale:  2 }).notNull(),
	message: text(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_post_tips_author_id").using("btree", table.authorId.asc().nullsLast().op("int4_ops")),
	index("idx_post_tips_post_id").using("btree", table.postId.asc().nullsLast().op("int4_ops")),
	index("idx_post_tips_tipper_id").using("btree", table.tipperId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.authorId],
			foreignColumns: [users.id],
			name: "post_tips_author_id_fkey"
		}),
	foreignKey({
			columns: [table.postId],
			foreignColumns: [posts.id],
			name: "post_tips_post_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.tipperId],
			foreignColumns: [users.id],
			name: "post_tips_tipper_id_fkey"
		}),
]);

export const userEquippedFontSize = pgTable("user_equipped_font_size", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	fontSizeId: varchar("font_size_id", { length: 50 }).notNull(),
	equippedAt: timestamp("equipped_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("user_equipped_font_size_user_id_key").on(table.userId),
]);

export const userFontSizes = pgTable("user_font_sizes", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	fontSizeId: varchar("font_size_id", { length: 50 }).notNull(),
	purchasedAt: timestamp("purchased_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("user_font_sizes_user_id_font_size_id_key").on(table.userId, table.fontSizeId),
]);

export const pointhistories = pgTable("pointhistories", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	type: varchar({ length: 50 }).notNull(),
	points: integer().notNull(),
	reason: text(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
});

export const fireCoinActivityConfig = pgTable("fire_coin_activity_config", {
	id: serial().primaryKey().notNull(),
	activityDate: date("activity_date").notNull(),
	totalFragments: integer("total_fragments").default(10000).notNull(),
	remainingFragments: integer("remaining_fragments").default(10000).notNull(),
	maxPerUser: integer("max_per_user").default(1200).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("fire_coin_activity_config_activity_date_key").on(table.activityDate),
]);

export const fireCoinUserFragments = pgTable("fire_coin_user_fragments", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	fragmentBalance: integer("fragment_balance").default(0).notNull(),
	lastClaimDate: date("last_claim_date"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("fire_coin_user_fragments_user_id_key").on(table.userId),
]);

export const fireCoinFragmentRecords = pgTable("fire_coin_fragment_records", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	fragmentsReceived: integer("fragments_received").notNull(),
	claimDate: date("claim_date").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
});

export const fireCoinExchangeRecords = pgTable("fire_coin_exchange_records", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	fragmentsUsed: integer("fragments_used").notNull(),
	fireCoinsReceived: integer("fire_coins_received").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
});

export const userPostSkins = pgTable("user_post_skins", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	postSkinId: varchar("post_skin_id", { length: 100 }).notNull(),
	purchaseTime: timestamp("purchase_time", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "user_post_skins_user_id_fkey"
		}),
	unique("user_post_skins_user_id_post_skin_id_key").on(table.userId, table.postSkinId),
]);

export const userEquippedPostSkin = pgTable("user_equipped_post_skin", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	postSkinId: varchar("post_skin_id", { length: 100 }),
	equippedTime: timestamp("equipped_time", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "user_equipped_post_skin_user_id_fkey"
		}),
	unique("user_equipped_post_skin_user_id_key").on(table.userId),
]);

export const userSignIns = pgTable("user_sign_ins", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	signInDate: date("sign_in_date").notNull(),
	consecutiveDays: integer("consecutive_days").default(1).notNull(),
	experienceGained: integer("experience_gained").default(3).notNull(),
	bonusExperience: integer("bonus_experience").default(0).notNull(),
	bonusReason: text("bonus_reason"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_user_sign_ins_date").using("btree", table.signInDate.asc().nullsLast().op("date_ops")),
	index("idx_user_sign_ins_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "user_sign_ins_user_id_fkey"
		}).onDelete("cascade"),
	unique("user_sign_ins_user_id_sign_in_date_key").on(table.userId, table.signInDate),
]);

export const fortuneCardCollection = pgTable("fortune_card_collection", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	cardType: varchar("card_type", { length: 50 }).notNull(),
	quantity: integer().default(1).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_fortune_card_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("fortune_card_collection_user_id_card_type_key").on(table.userId, table.cardType),
]);

export const fortuneCardRedemption = pgTable("fortune_card_redemption", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	collectionName: varchar("collection_name", { length: 50 }).notNull(),
	rewardType: varchar("reward_type", { length: 20 }).notNull(),
	contributionPoints: integer("contribution_points").default(0),
	fireCoins: integer("fire_coins").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_fortune_redemption_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const fortuneCardDailyClaim = pgTable("fortune_card_daily_claim", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	claimDate: date("claim_date").notNull(),
	cardType: varchar("card_type", { length: 50 }).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	claimTime: timestamp("claim_time", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("idx_fortune_claim_time").using("btree", table.claimTime.asc().nullsLast().op("timestamp_ops")),
	index("idx_fortune_claim_user_date").using("btree", table.userId.asc().nullsLast().op("int4_ops"), table.claimDate.asc().nullsLast().op("int4_ops")),
]);

export const newYearFlipRecords = pgTable("new_year_flip_records", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	cost: integer().notNull(),
	rewardType: varchar("reward_type", { length: 50 }).notNull(),
	rewardValue: numeric("reward_value").default('0').notNull(),
	rewardName: varchar("reward_name", { length: 100 }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_flip_created").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_flip_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const newYearCashWinners = pgTable("new_year_cash_winners", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	userEmail: varchar("user_email", { length: 255 }).notNull(),
	amount: numeric({ precision: 10, scale:  2 }).notNull(),
	winId: varchar("win_id", { length: 36 }).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_cash_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("new_year_cash_winners_win_id_key").on(table.winId),
]);

export const newYearThemeWinners = pgTable("new_year_theme_winners", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("new_year_theme_winners_user_id_key").on(table.userId),
]);

export const paywallPurchases = pgTable("paywall_purchases", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	postId: integer("post_id").notNull(),
	paywallId: varchar("paywall_id", { length: 255 }).notNull(),
	price: integer().notNull(),
	type: varchar({ length: 50 }).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	expiresAt: timestamp("expires_at", { mode: 'string' }),
}, (table) => [
	unique("paywall_purchases_user_id_post_id_paywall_id_key").on(table.userId, table.postId, table.paywallId),
]);

export const userNewyearIconPermissions = pgTable("user_newyear_icon_permissions", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	hasPermission: boolean("has_permission").default(false),
	obtainedAt: timestamp("obtained_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("user_newyear_icon_permissions_user_id_key").on(table.userId),
]);

export const apiKeys = pgTable("api_keys", {
	id: serial().primaryKey().notNull(),
	keyHash: varchar("key_hash", { length: 64 }).notNull(),
	name: varchar({ length: 100 }).notNull(),
	description: text(),
	ownerEmail: varchar("owner_email", { length: 255 }).notNull(),
	permissions: text().array().default(["RAY['read'::tex"]).notNull(),
	status: varchar({ length: 20 }).default('active').notNull(),
	rateLimit: integer("rate_limit").default(60).notNull(),
	allowedIps: text("allowed_ips").array(),
	allowedEndpoints: text("allowed_endpoints").array(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	expiresAt: timestamp("expires_at", { mode: 'string' }),
	lastUsedAt: timestamp("last_used_at", { mode: 'string' }),
	usageCount: integer("usage_count").default(0),
}, (table) => [
	index("idx_api_keys_key_hash").using("btree", table.keyHash.asc().nullsLast().op("text_ops")),
	index("idx_api_keys_owner").using("btree", table.ownerEmail.asc().nullsLast().op("text_ops")),
	unique("api_keys_key_hash_key").on(table.keyHash),
]);

export const posts = pgTable("posts", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	categoryId: integer("category_id").notNull(),
	title: varchar({ length: 200 }).notNull(),
	content: text().notNull(),
	likes: integer().default(0),
	commentsCount: integer("comments_count").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	status: varchar({ length: 20 }).default('pending'),
	rejectReason: text("reject_reason"),
	isFeatured: boolean("is_featured").default(false),
	imageKey: text("image_key"),
	isPinned: boolean("is_pinned").default(false),
	linkRecognition: boolean("link_recognition").default(true),
	linkSettings: text("link_settings").default('{}'),
	customConfig: text("custom_config"),
	channelId: integer("channel_id"),
	aiSummary: text("ai_summary"),
	location: varchar({ length: 200 }),
	latitude: numeric({ precision: 10, scale:  8 }),
	longitude: numeric({ precision: 11, scale:  8 }),
	postType: varchar("post_type", { length: 20 }).default('post'),
	pinned: boolean().default(false),
});

export const channelAdmins = pgTable("channel_admins", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	userId: integer("user_id").notNull(),
	role: varchar({ length: 20 }).default('admin'),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_channel_admins_channel").using("btree", table.channelId.asc().nullsLast().op("int4_ops")),
	index("idx_channel_admins_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.channelId],
			foreignColumns: [channels.id],
			name: "channel_admins_channel_id_fkey"
		}).onDelete("cascade"),
	unique("channel_admins_channel_id_user_id_key").on(table.channelId, table.userId),
]);

export const channels = pgTable("channels", {
	id: serial().primaryKey().notNull(),
	name: varchar({ length: 100 }).notNull(),
	description: text(),
	iconKey: varchar("icon_key", { length: 255 }),
	iconUrl: text("icon_url"),
	creatorId: integer("creator_id").notNull(),
	isOfficial: boolean("is_official").default(false),
	postCount: integer("post_count").default(0),
	todayPostCount: integer("today_post_count").default(0),
	lastPostDate: date("last_post_date"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
	banStatus: varchar("ban_status", { length: 20 }).default('active'),
	banReason: text("ban_reason"),
	isPro: boolean("is_pro").default(false),
	proCreatedAt: timestamp("pro_created_at", { mode: 'string' }),
	proExpiredAt: timestamp("pro_expired_at", { mode: 'string' }),
	isProBanned: boolean("is_pro_banned").default(false),
	proBanReason: text("pro_ban_reason"),
	proBanExpiredAt: timestamp("pro_ban_expired_at", { mode: 'string' }),
	certificationText: varchar("certification_text", { length: 100 }),
	certificationBadge: varchar("certification_badge", { length: 50 }),
	coverUrl: text("cover_url"),
	coverKey: varchar("cover_key", { length: 255 }),
}, (table) => [
	index("idx_channels_ban_status").using("btree", table.banStatus.asc().nullsLast().op("text_ops")),
	index("idx_channels_creator").using("btree", table.creatorId.asc().nullsLast().op("int4_ops")),
	index("idx_channels_is_pro").using("btree", table.isPro.asc().nullsLast().op("bool_ops")),
	index("idx_channels_official").using("btree", table.isOfficial.asc().nullsLast().op("bool_ops")),
	index("idx_channels_pro_banned").using("btree", table.isProBanned.asc().nullsLast().op("bool_ops")),
	index("idx_channels_today_count").using("btree", table.todayPostCount.desc().nullsFirst().op("int4_ops")),
	unique("channels_name_key").on(table.name),
]);

export const userFollows = pgTable("user_follows", {
	id: serial().primaryKey().notNull(),
	followerId: integer("follower_id").notNull(),
	followingId: integer("following_id").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_user_follows_follower").using("btree", table.followerId.asc().nullsLast().op("int4_ops")),
	index("idx_user_follows_following").using("btree", table.followingId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.followerId],
			foreignColumns: [users.id],
			name: "user_follows_follower_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.followingId],
			foreignColumns: [users.id],
			name: "user_follows_following_id_fkey"
		}).onDelete("cascade"),
	unique("user_follows_follower_id_following_id_key").on(table.followerId, table.followingId),
]);

export const privateMessages = pgTable("private_messages", {
	id: serial().primaryKey().notNull(),
	senderId: integer("sender_id").notNull(),
	receiverId: integer("receiver_id").notNull(),
	content: text().notNull(),
	imageKey: varchar("image_key", { length: 255 }),
	imageUrl: text("image_url"),
	isRead: boolean("is_read").default(false),
	readAt: timestamp("read_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_pm_created").using("btree", table.createdAt.desc().nullsFirst().op("timestamp_ops")),
	index("idx_pm_is_read").using("btree", table.isRead.asc().nullsLast().op("bool_ops")),
	index("idx_pm_receiver").using("btree", table.receiverId.asc().nullsLast().op("int4_ops")),
	index("idx_pm_sender").using("btree", table.senderId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.receiverId],
			foreignColumns: [users.id],
			name: "private_messages_receiver_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.senderId],
			foreignColumns: [users.id],
			name: "private_messages_sender_id_fkey"
		}).onDelete("cascade"),
]);

export const privateMessageAttachments = pgTable("private_message_attachments", {
	id: serial().primaryKey().notNull(),
	messageId: integer("message_id").notNull(),
	type: varchar({ length: 20 }).default('image'),
	fileKey: varchar("file_key", { length: 255 }),
	fileUrl: text("file_url"),
	fileName: varchar("file_name", { length: 255 }),
	fileSize: integer("file_size"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_pm_attachments_message").using("btree", table.messageId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.messageId],
			foreignColumns: [privateMessages.id],
			name: "private_message_attachments_message_id_fkey"
		}).onDelete("cascade"),
]);

export const searchRecords = pgTable("search_records", {
	id: serial().primaryKey().notNull(),
	keyword: varchar({ length: 100 }).notNull(),
	userId: integer("user_id"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_search_records_created_at").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_search_records_keyword").using("btree", table.keyword.asc().nullsLast().op("text_ops")),
]);

export const videoAds = pgTable("video_ads", {
	id: serial().primaryKey().notNull(),
	name: varchar({ length: 100 }).notNull(),
	description: text(),
	videoUrl: text("video_url").notNull(),
	thumbnailUrl: text("thumbnail_url"),
	duration: integer().default(0),
	weight: integer().default(1),
	rewardCoins: integer("reward_coins").default(1),
	requiredWatchTime: integer("required_watch_time").default(0),
	linkUrl: text("link_url"),
	linkText: varchar("link_text", { length: 100 }),
	isActive: boolean("is_active").default(true),
	creatorId: integer("creator_id"),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_video_ads_is_active").using("btree", table.isActive.asc().nullsLast().op("bool_ops")),
]);

export const adClicks = pgTable("ad_clicks", {
	id: serial().primaryKey().notNull(),
	adId: integer("ad_id").notNull(),
	userId: integer("user_id"),
	ipAddress: varchar("ip_address", { length: 50 }),
	userAgent: text("user_agent"),
	clickedAt: timestamp("clicked_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_ad_clicks_ad_id").using("btree", table.adId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.adId],
			foreignColumns: [ads.id],
			name: "ad_clicks_ad_id_fkey"
		}).onDelete("cascade"),
]);

export const adImpressions = pgTable("ad_impressions", {
	id: serial().primaryKey().notNull(),
	adId: integer("ad_id").notNull(),
	userId: integer("user_id"),
	slotId: varchar("slot_id", { length: 50 }).notNull(),
	shownAt: timestamp("shown_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_ad_impressions_ad_id").using("btree", table.adId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.adId],
			foreignColumns: [ads.id],
			name: "ad_impressions_ad_id_fkey"
		}).onDelete("cascade"),
]);

export const videoAdViews = pgTable("video_ad_views", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	videoAdId: integer("video_ad_id").notNull(),
	watchDuration: integer("watch_duration").default(0),
	rewardGiven: boolean("reward_given").default(false),
	rewardAmount: integer("reward_amount").default(0),
	clickedAction: boolean("clicked_action").default(false),
	viewedAt: timestamp("viewed_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_video_ad_views_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	index("idx_video_ad_views_video_id").using("btree", table.videoAdId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.videoAdId],
			foreignColumns: [videoAds.id],
			name: "video_ad_views_video_ad_id_fkey"
		}).onDelete("cascade"),
]);

export const videoAdSettings = pgTable("video_ad_settings", {
	id: integer().default(1).primaryKey().notNull(),
	playMode: varchar("play_mode", { length: 20 }).default('random').notNull(),
	requireClickAction: boolean("require_click_action").default(false),
	dailyViewLimit: integer("daily_view_limit").default(10),
	cooldownSeconds: integer("cooldown_seconds").default(30),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	check("single_row", sql`id = 1`),
	check("valid_play_mode", sql`(play_mode)::text = ANY ((ARRAY['random'::character varying, 'weighted'::character varying])::text[])`),
]);

export const userDailyVideoViews = pgTable("user_daily_video_views", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	viewDate: date("view_date").notNull(),
	viewCount: integer("view_count").default(0),
	totalReward: integer("total_reward").default(0),
	lastViewAt: timestamp("last_view_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_user_daily_video_views_user_date").using("btree", table.userId.asc().nullsLast().op("int4_ops"), table.viewDate.asc().nullsLast().op("date_ops")),
	unique("user_daily_video_views_user_id_view_date_key").on(table.userId, table.viewDate),
]);

export const adSlots = pgTable("ad_slots", {
	id: varchar({ length: 50 }).primaryKey().notNull(),
	name: varchar({ length: 100 }).notNull(),
	description: text(),
	type: varchar({ length: 20 }).default('banner').notNull(),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	aspectRatio: varchar("aspect_ratio", { length: 20 }).default('16:9'),
	maxWidth: varchar("max_width", { length: 20 }).default('800px'),
	maxAds: integer("max_ads").default(3),
	placement: varchar({ length: 20 }),
	device: varchar({ length: 20 }),
	page: varchar({ length: 100 }),
});

export const skyeyeRiskProfiles = pgTable("skyeye_risk_profiles", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	riskScore: integer("risk_score").default(0),
	riskLevel: varchar("risk_level", { length: 20 }).default('low'),
	accountScore: integer("account_score").default(0),
	behaviorScore: integer("behavior_score").default(0),
	deviceScore: integer("device_score").default(0),
	contentScore: integer("content_score").default(0),
	totalViolations: integer("total_violations").default(0),
	totalWarnings: integer("total_warnings").default(0),
	totalBans: integer("total_bans").default(0),
	firstRiskEvent: timestamp("first_risk_event", { mode: 'string' }),
	lastRiskEvent: timestamp("last_risk_event", { mode: 'string' }),
	lastScoreUpdate: timestamp("last_score_update", { mode: 'string' }).defaultNow(),
	improvementSuggestions: text("improvement_suggestions"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_skyeye_risk_level").using("btree", table.riskLevel.asc().nullsLast().op("text_ops")),
	index("idx_skyeye_risk_score").using("btree", table.riskScore.desc().nullsFirst().op("int4_ops")),
	index("idx_skyeye_risk_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "skyeye_risk_profiles_user_id_fkey"
		}).onDelete("cascade"),
	unique("skyeye_risk_profiles_user_id_key").on(table.userId),
]);

export const skyeyeBehaviorLogs = pgTable("skyeye_behavior_logs", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	actionType: varchar("action_type", { length: 50 }).notNull(),
	actionDetail: text("action_detail"),
	deviceFingerprint: varchar("device_fingerprint", { length: 255 }),
	ipAddress: varchar("ip_address", { length: 50 }),
	userAgent: text("user_agent"),
	isSuspicious: boolean("is_suspicious").default(false),
	riskFactors: text("risk_factors"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_skyeye_behavior_suspicious").using("btree", table.isSuspicious.asc().nullsLast().op("bool_ops")),
	index("idx_skyeye_behavior_time").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_skyeye_behavior_type").using("btree", table.actionType.asc().nullsLast().op("text_ops")),
	index("idx_skyeye_behavior_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "skyeye_behavior_logs_user_id_fkey"
		}).onDelete("cascade"),
]);

export const skyeyeBlacklist = pgTable("skyeye_blacklist", {
	id: serial().primaryKey().notNull(),
	listType: varchar("list_type", { length: 50 }).notNull(),
	targetValue: text("target_value").notNull(),
	reason: text().notNull(),
	riskEventId: integer("risk_event_id"),
	isPermanent: boolean("is_permanent").default(false),
	expiresAt: timestamp("expires_at", { mode: 'string' }),
	createdBy: integer("created_by"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_skyeye_blacklist_expires").using("btree", table.expiresAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_skyeye_blacklist_type").using("btree", table.listType.asc().nullsLast().op("text_ops")),
	index("idx_skyeye_blacklist_value").using("btree", table.targetValue.asc().nullsLast().op("text_ops")),
	unique("skyeye_blacklist_list_type_target_value_key").on(table.listType, table.targetValue),
]);

export const skyeyeRiskEvents = pgTable("skyeye_risk_events", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	eventType: varchar("event_type", { length: 50 }).notNull(),
	eventLevel: varchar("event_level", { length: 20 }).notNull(),
	eventSource: varchar("event_source", { length: 50 }),
	title: varchar({ length: 255 }).notNull(),
	description: text(),
	evidence: text(),
	relatedType: varchar("related_type", { length: 50 }),
	relatedId: integer("related_id"),
	status: varchar({ length: 20 }).default('pending'),
	actionTaken: varchar("action_taken", { length: 50 }),
	processedBy: integer("processed_by"),
	processedAt: timestamp("processed_at", { mode: 'string' }),
	scoreImpact: integer("score_impact").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_skyeye_event_level").using("btree", table.eventLevel.asc().nullsLast().op("text_ops")),
	index("idx_skyeye_event_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_skyeye_event_time").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_skyeye_event_type").using("btree", table.eventType.asc().nullsLast().op("text_ops")),
	index("idx_skyeye_event_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "skyeye_risk_events_user_id_fkey"
		}).onDelete("cascade"),
]);

export const skyeyeRiskRules = pgTable("skyeye_risk_rules", {
	id: serial().primaryKey().notNull(),
	ruleCode: varchar("rule_code", { length: 100 }).notNull(),
	ruleName: varchar("rule_name", { length: 255 }).notNull(),
	ruleType: varchar("rule_type", { length: 50 }).notNull(),
	description: text(),
	conditions: text().notNull(),
	scoreImpact: integer("score_impact").default(0),
	action: varchar({ length: 50 }).default('warn'),
	isEnabled: boolean("is_enabled").default(true),
	priority: integer().default(100),
	triggerCount: integer("trigger_count").default(0),
	falsePositiveCount: integer("false_positive_count").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_skyeye_rule_code").using("btree", table.ruleCode.asc().nullsLast().op("text_ops")),
	index("idx_skyeye_rule_enabled").using("btree", table.isEnabled.asc().nullsLast().op("bool_ops")),
	index("idx_skyeye_rule_type").using("btree", table.ruleType.asc().nullsLast().op("text_ops")),
	unique("skyeye_risk_rules_rule_code_key").on(table.ruleCode),
]);

export const skyeyeWhitelist = pgTable("skyeye_whitelist", {
	id: serial().primaryKey().notNull(),
	listType: varchar("list_type", { length: 50 }).notNull(),
	targetValue: text("target_value").notNull(),
	reason: text(),
	createdBy: integer("created_by"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_skyeye_whitelist_type").using("btree", table.listType.asc().nullsLast().op("text_ops")),
	unique("skyeye_whitelist_list_type_target_value_key").on(table.listType, table.targetValue),
]);

export const skyeyeDeviceFingerprints = pgTable("skyeye_device_fingerprints", {
	id: serial().primaryKey().notNull(),
	fingerprintHash: varchar("fingerprint_hash", { length: 255 }).notNull(),
	deviceType: varchar("device_type", { length: 50 }),
	osType: varchar("os_type", { length: 50 }),
	browserType: varchar("browser_type", { length: 50 }),
	screenResolution: varchar("screen_resolution", { length: 50 }),
	userIds: text("user_ids"),
	isSuspicious: boolean("is_suspicious").default(false),
	suspicionReason: text("suspicion_reason"),
	loginCount: integer("login_count").default(0),
	lastSeenAt: timestamp("last_seen_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_skyeye_device_hash").using("btree", table.fingerprintHash.asc().nullsLast().op("text_ops")),
	index("idx_skyeye_device_suspicious").using("btree", table.isSuspicious.asc().nullsLast().op("bool_ops")),
	unique("skyeye_device_fingerprints_fingerprint_hash_key").on(table.fingerprintHash),
]);

export const skyeyeAppeals = pgTable("skyeye_appeals", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	riskEventId: integer("risk_event_id").notNull(),
	appealReason: text("appeal_reason").notNull(),
	appealEvidence: text("appeal_evidence"),
	status: varchar({ length: 20 }).default('pending'),
	reviewedBy: integer("reviewed_by"),
	reviewedAt: timestamp("reviewed_at", { mode: 'string' }),
	reviewResult: text("review_result"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_skyeye_appeal_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_skyeye_appeal_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.riskEventId],
			foreignColumns: [skyeyeRiskEvents.id],
			name: "skyeye_appeals_risk_event_id_fkey"
		}),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "skyeye_appeals_user_id_fkey"
		}).onDelete("cascade"),
]);

export const aegisRiskProfiles = pgTable("aegis_risk_profiles", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	riskScore: integer("risk_score").default(0),
	riskLevel: varchar("risk_level", { length: 20 }).default('low'),
	accountScore: integer("account_score").default(0),
	behaviorScore: integer("behavior_score").default(0),
	deviceScore: integer("device_score").default(0),
	contentScore: integer("content_score").default(0),
	totalViolations: integer("total_violations").default(0),
	totalWarnings: integer("total_warnings").default(0),
	totalBans: integer("total_bans").default(0),
	firstRiskEvent: timestamp("first_risk_event", { mode: 'string' }),
	lastRiskEvent: timestamp("last_risk_event", { mode: 'string' }),
	lastScoreUpdate: timestamp("last_score_update", { mode: 'string' }).defaultNow(),
	improvementSuggestions: text("improvement_suggestions"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_aegis_risk_level").using("btree", table.riskLevel.asc().nullsLast().op("text_ops")),
	index("idx_aegis_risk_score").using("btree", table.riskScore.desc().nullsFirst().op("int4_ops")),
	index("idx_aegis_risk_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	index("idx_risk_profiles_level").using("btree", table.riskLevel.asc().nullsLast().op("text_ops")),
	index("idx_risk_profiles_score").using("btree", table.riskScore.desc().nullsFirst().op("int4_ops")),
	index("idx_risk_profiles_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "aegis_risk_profiles_user_id_fkey"
		}).onDelete("cascade"),
	unique("aegis_risk_profiles_user_id_key").on(table.userId),
]);

export const aegisBehaviorLogs = pgTable("aegis_behavior_logs", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	actionType: varchar("action_type", { length: 50 }).notNull(),
	actionDetail: text("action_detail"),
	deviceFingerprint: varchar("device_fingerprint", { length: 255 }),
	ipAddress: varchar("ip_address", { length: 50 }),
	userAgent: text("user_agent"),
	isSuspicious: boolean("is_suspicious").default(false),
	riskFactors: text("risk_factors"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_aegis_behavior_suspicious").using("btree", table.isSuspicious.asc().nullsLast().op("bool_ops")),
	index("idx_aegis_behavior_time").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_aegis_behavior_type").using("btree", table.actionType.asc().nullsLast().op("text_ops")),
	index("idx_aegis_behavior_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	index("idx_behavior_logs_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "aegis_behavior_logs_user_id_fkey"
		}).onDelete("cascade"),
]);

export const aegisRiskEvents = pgTable("aegis_risk_events", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	eventType: varchar("event_type", { length: 50 }).notNull(),
	eventLevel: varchar("event_level", { length: 20 }).notNull(),
	eventSource: varchar("event_source", { length: 50 }),
	title: varchar({ length: 255 }).notNull(),
	description: text(),
	evidence: text(),
	relatedType: varchar("related_type", { length: 50 }),
	relatedId: integer("related_id"),
	status: varchar({ length: 20 }).default('pending'),
	actionTaken: varchar("action_taken", { length: 50 }),
	processedBy: integer("processed_by"),
	processedAt: timestamp("processed_at", { mode: 'string' }),
	scoreImpact: integer("score_impact").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_aegis_event_level").using("btree", table.eventLevel.asc().nullsLast().op("text_ops")),
	index("idx_aegis_event_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_aegis_event_time").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_aegis_event_type").using("btree", table.eventType.asc().nullsLast().op("text_ops")),
	index("idx_aegis_event_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	index("idx_risk_events_level").using("btree", table.eventLevel.asc().nullsLast().op("text_ops")),
	index("idx_risk_events_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_risk_events_time").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_risk_events_type").using("btree", table.eventType.asc().nullsLast().op("text_ops")),
	index("idx_risk_events_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "aegis_risk_events_user_id_fkey"
		}).onDelete("cascade"),
]);

export const aegisRiskRules = pgTable("aegis_risk_rules", {
	id: serial().primaryKey().notNull(),
	ruleCode: varchar("rule_code", { length: 100 }).notNull(),
	ruleName: varchar("rule_name", { length: 255 }).notNull(),
	ruleType: varchar("rule_type", { length: 50 }).notNull(),
	description: text(),
	conditions: text().notNull(),
	scoreImpact: integer("score_impact").default(0),
	action: varchar({ length: 50 }).default('warn'),
	isEnabled: boolean("is_enabled").default(true),
	priority: integer().default(100),
	triggerCount: integer("trigger_count").default(0),
	falsePositiveCount: integer("false_positive_count").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_aegis_rule_code").using("btree", table.ruleCode.asc().nullsLast().op("text_ops")),
	index("idx_aegis_rule_enabled").using("btree", table.isEnabled.asc().nullsLast().op("bool_ops")),
	index("idx_aegis_rule_type").using("btree", table.ruleType.asc().nullsLast().op("text_ops")),
	index("idx_risk_rules_code").using("btree", table.ruleCode.asc().nullsLast().op("text_ops")),
	index("idx_risk_rules_enabled").using("btree", table.isEnabled.asc().nullsLast().op("bool_ops")),
	index("idx_risk_rules_type").using("btree", table.ruleType.asc().nullsLast().op("text_ops")),
	unique("aegis_risk_rules_rule_code_key").on(table.ruleCode),
]);

export const aegisGangDetections = pgTable("aegis_gang_detections", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	gangType: varchar("gang_type", { length: 50 }).notNull(),
	membersCount: integer("members_count").default(0),
	evidenceCount: integer("evidence_count").default(0),
	confidence: numeric({ precision: 3, scale:  2 }).default('0'),
	evidenceDetails: jsonb("evidence_details"),
	status: varchar({ length: 20 }).default('detected'),
	processedAt: timestamp("processed_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_gang_detections_time").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_gang_detections_type").using("btree", table.gangType.asc().nullsLast().op("text_ops")),
	index("idx_gang_detections_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const aegisDeviceFingerprints = pgTable("aegis_device_fingerprints", {
	id: serial().primaryKey().notNull(),
	fingerprintHash: varchar("fingerprint_hash", { length: 255 }).notNull(),
	deviceType: varchar("device_type", { length: 50 }),
	osType: varchar("os_type", { length: 50 }),
	browserType: varchar("browser_type", { length: 50 }),
	screenResolution: varchar("screen_resolution", { length: 50 }),
	userIds: text("user_ids"),
	isSuspicious: boolean("is_suspicious").default(false),
	suspicionReason: text("suspicion_reason"),
	loginCount: integer("login_count").default(0),
	lastSeenAt: timestamp("last_seen_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_aegis_device_hash").using("btree", table.fingerprintHash.asc().nullsLast().op("text_ops")),
	index("idx_aegis_device_suspicious").using("btree", table.isSuspicious.asc().nullsLast().op("bool_ops")),
	unique("aegis_device_fingerprints_fingerprint_hash_key").on(table.fingerprintHash),
]);

export const gameConfig = pgTable("game_config", {
	key: varchar({ length: 60 }).primaryKey().notNull(),
	value: jsonb().notNull(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
});

export const aegisAppeals = pgTable("aegis_appeals", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	riskEventId: integer("risk_event_id").notNull(),
	appealReason: text("appeal_reason").notNull(),
	appealEvidence: text("appeal_evidence"),
	status: varchar({ length: 20 }).default('pending'),
	reviewedBy: integer("reviewed_by"),
	reviewedAt: timestamp("reviewed_at", { mode: 'string' }),
	reviewResult: text("review_result"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_aegis_appeal_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_aegis_appeal_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	index("idx_appeals_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_appeals_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.riskEventId],
			foreignColumns: [aegisRiskEvents.id],
			name: "aegis_appeals_risk_event_id_fkey"
		}),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "aegis_appeals_user_id_fkey"
		}).onDelete("cascade"),
]);

export const aegisUserRestrictions = pgTable("aegis_user_restrictions", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	restrictionType: varchar("restriction_type", { length: 50 }).notNull(),
	reason: text().notNull(),
	restrictedBy: integer("restricted_by").notNull(),
	expiresAt: timestamp("expires_at", { mode: 'string' }),
	isPermanent: boolean("is_permanent").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_user_restrictions_expires").using("btree", table.expiresAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_user_restrictions_type").using("btree", table.restrictionType.asc().nullsLast().op("text_ops")),
	index("idx_user_restrictions_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("aegis_user_restrictions_user_id_restriction_type_key").on(table.userId, table.restrictionType),
]);

export const aegisOperationLogs = pgTable("aegis_operation_logs", {
	id: serial().primaryKey().notNull(),
	operatorId: integer("operator_id").notNull(),
	operatorEmail: varchar("operator_email", { length: 255 }).notNull(),
	operationType: varchar("operation_type", { length: 100 }).notNull(),
	targetType: varchar("target_type", { length: 50 }).notNull(),
	targetId: varchar("target_id", { length: 100 }).notNull(),
	targetValue: text("target_value"),
	reason: text(),
	details: text(),
	ipAddress: varchar("ip_address", { length: 50 }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_operation_logs_operator").using("btree", table.operatorId.asc().nullsLast().op("int4_ops")),
	index("idx_operation_logs_target").using("btree", table.targetType.asc().nullsLast().op("text_ops"), table.targetId.asc().nullsLast().op("text_ops")),
	index("idx_operation_logs_time").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_operation_logs_type").using("btree", table.operationType.asc().nullsLast().op("text_ops")),
]);

export const aegisDeviceLogs = pgTable("aegis_device_logs", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	deviceHash: varchar("device_hash", { length: 64 }).notNull(),
	ipAddress: varchar("ip_address", { length: 45 }),
	userAgent: text("user_agent"),
	fingerprintData: jsonb("fingerprint_data"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_device_logs_hash").using("btree", table.deviceHash.asc().nullsLast().op("text_ops")),
	index("idx_device_logs_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const aegisAutoDecisions = pgTable("aegis_auto_decisions", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	action: varchar({ length: 20 }).notNull(),
	reason: text(),
	riskScore: numeric("risk_score", { precision: 5, scale:  2 }),
	confidence: numeric({ precision: 3, scale:  2 }),
	restrictions: text().array(),
	expiresAt: timestamp("expires_at", { mode: 'string' }),
	autoProcessed: boolean("auto_processed").default(true),
	appealed: boolean().default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_auto_decisions_action").using("btree", table.action.asc().nullsLast().op("text_ops")),
	index("idx_auto_decisions_time").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_auto_decisions_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const aegisBehaviorBaselines = pgTable("aegis_behavior_baselines", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	metrics: jsonb(),
	lastUpdated: timestamp("last_updated", { mode: 'string' }).defaultNow(),
	sampleSize: integer("sample_size").default(0),
	confidence: numeric({ precision: 3, scale:  2 }).default('0'),
}, (table) => [
	index("idx_behavior_baselines_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("aegis_behavior_baselines_user_id_key").on(table.userId),
]);

export const ads = pgTable("ads", {
	id: serial().primaryKey().notNull(),
	slotId: varchar("slot_id", { length: 50 }).notNull(),
	name: varchar({ length: 100 }).notNull(),
	description: text(),
	type: varchar({ length: 20 }).default('image').notNull(),
	mediaUrl: text("media_url").notNull(),
	linkUrl: text("link_url"),
	weight: integer().default(1),
	isActive: boolean("is_active").default(true),
	startTime: timestamp("start_time", { mode: 'string' }),
	endTime: timestamp("end_time", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	creatorId: integer("creator_id"),
	mediaKey: text("media_key"),
	ctaText: varchar("cta_text", { length: 50 }),
	position: varchar({ length: 20 }).default('top'),
	maxShowPerDay: integer("max_show_per_day").default(0),
}, (table) => [
	index("idx_ads_is_active").using("btree", table.isActive.asc().nullsLast().op("bool_ops")),
	index("idx_ads_slot_id").using("btree", table.slotId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.slotId],
			foreignColumns: [adSlots.id],
			name: "ads_slot_id_fkey"
		}).onDelete("cascade"),
	check("valid_ad_type", sql`(type)::text = ANY ((ARRAY['image'::character varying, 'video'::character varying, 'text'::character varying, 'card'::character varying, 'float'::character varying, 'popup'::character varying])::text[])`),
]);

export const aegisCorrectionLogs = pgTable("aegis_correction_logs", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	actionType: varchar("action_type", { length: 50 }).notNull(),
	reason: text(),
	autoTriggered: boolean("auto_triggered"),
	details: jsonb(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_correction_logs_type").using("btree", table.actionType.asc().nullsLast().op("text_ops")),
	index("idx_correction_logs_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const aegisModelFeedback = pgTable("aegis_model_feedback", {
	id: serial().primaryKey().notNull(),
	featureName: varchar("feature_name", { length: 100 }).notNull(),
	falsePositiveRate: numeric("false_positive_rate", { precision: 5, scale:  4 }),
	suggestedWeightAdjustment: numeric("suggested_weight_adjustment", { precision: 5, scale:  4 }),
	sampleSize: integer("sample_size"),
	applied: boolean().default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_model_feedback_feature").using("btree", table.featureName.asc().nullsLast().op("text_ops")),
]);

export const aegisContentAnalysisLogs = pgTable("aegis_content_analysis_logs", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	contentHash: varchar("content_hash", { length: 64 }),
	contentPreview: text("content_preview"),
	aiScore: numeric("ai_score", { precision: 5, scale:  2 }).default('0'),
	spamScore: numeric("spam_score", { precision: 5, scale:  2 }).default('0'),
	plagiarismScore: numeric("plagiarism_score", { precision: 5, scale:  2 }).default('0'),
	confidence: numeric({ precision: 3, scale:  2 }).default('0'),
	passedVerification: boolean("passed_verification").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_content_analysis_hash").using("btree", table.contentHash.asc().nullsLast().op("text_ops")),
	index("idx_content_analysis_time").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_content_analysis_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const aegisContentFingerprints = pgTable("aegis_content_fingerprints", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	content: text(),
	fingerprint: varchar({ length: 64 }).notNull(),
	contentType: varchar("content_type", { length: 50 }),
	similarityChecked: boolean("similarity_checked").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_content_fingerprint_hash").using("btree", table.fingerprint.asc().nullsLast().op("text_ops")),
	index("idx_content_fingerprint_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const aegisSpamTemplates = pgTable("aegis_spam_templates", {
	id: varchar({ length: 50 }).primaryKey().notNull(),
	pattern: text().notNull(),
	category: varchar({ length: 50 }).notNull(),
	keywords: jsonb(),
	isActive: boolean("is_active").default(true),
	matchCount: integer("match_count").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_spam_templates_active").using("btree", table.isActive.asc().nullsLast().op("bool_ops")),
	index("idx_spam_templates_category").using("btree", table.category.asc().nullsLast().op("text_ops")),
]);

export const aegisWaterArmyDetections = pgTable("aegis_water_army_detections", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	waterArmyType: varchar("water_army_type", { length: 50 }).notNull(),
	confidence: numeric({ precision: 3, scale:  2 }).default('0'),
	features: jsonb(),
	evidence: jsonb(),
	status: varchar({ length: 20 }).default('detected'),
	processedAt: timestamp("processed_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_water_army_time").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_water_army_type").using("btree", table.waterArmyType.asc().nullsLast().op("text_ops")),
	index("idx_water_army_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const aegisHoneyPots = pgTable("aegis_honey_pots", {
	id: varchar({ length: 50 }).primaryKey().notNull(),
	path: varchar({ length: 255 }).notNull(),
	method: varchar({ length: 10 }).notNull(),
	response: varchar({ length: 20 }).notNull(),
	trapAction: varchar("trap_action", { length: 20 }),
	priority: integer().default(50),
	enabled: boolean().default(true),
	triggerCount: integer("trigger_count").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_honey_pots_path").using("btree", table.path.asc().nullsLast().op("text_ops")),
]);

export const aegisHoneyPotTriggers = pgTable("aegis_honey_pot_triggers", {
	id: serial().primaryKey().notNull(),
	trapId: varchar("trap_id", { length: 50 }).notNull(),
	ip: varchar({ length: 45 }).notNull(),
	userAgent: text("user_agent"),
	path: varchar({ length: 255 }),
	method: varchar({ length: 10 }),
	headers: jsonb(),
	body: text(),
	suspicionScore: numeric("suspicion_score", { precision: 5, scale:  2 }).default('0'),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_honey_pot_traps_ip").using("btree", table.ip.asc().nullsLast().op("text_ops")),
	index("idx_honey_pot_traps_time").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_honey_pot_traps_trap").using("btree", table.trapId.asc().nullsLast().op("text_ops")),
]);

export const aegisDelayedDecisions = pgTable("aegis_delayed_decisions", {
	id: varchar({ length: 50 }).primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	action: varchar({ length: 100 }).notNull(),
	originalRisk: numeric("original_risk", { precision: 5, scale:  2 }).default('0'),
	collectedData: jsonb("collected_data"),
	finalDecision: varchar("final_decision", { length: 20 }),
	decidedAt: timestamp("decided_at", { mode: 'string' }),
	collectedAt: timestamp("collected_at", { mode: 'string' }).defaultNow(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_delayed_decisions_final").using("btree", table.finalDecision.asc().nullsLast().op("text_ops")),
	index("idx_delayed_decisions_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const gameVersions = pgTable("game_versions", {
	id: serial().primaryKey().notNull(),
	gameId: integer("game_id").notNull(),
	version: varchar({ length: 20 }).notNull(),
	fileKey: text("file_key").notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	fileSize: bigint("file_size", { mode: "number" }).default(0),
	scanVerdict: varchar("scan_verdict", { length: 12 }).default('rejected').notNull(),
	scanReport: jsonb("scan_report"),
	status: varchar({ length: 20 }).default('rejected').notNull(),
	reviewNote: text("review_note"),
	reviewedBy: text("reviewed_by"),
	reviewedAt: timestamp("reviewed_at", { mode: 'string' }),
	uploadedBy: integer("uploaded_by").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_game_versions_game").using("btree", table.gameId.asc().nullsLast().op("int4_ops")),
	index("idx_game_versions_status").using("btree", table.gameId.asc().nullsLast().op("int4_ops"), table.status.asc().nullsLast().op("text_ops")),
	unique("uq_game_version").on(table.gameId, table.version),
]);

export const aegisFakeDataProfiles = pgTable("aegis_fake_data_profiles", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	fakePosts: integer("fake_posts").default(0),
	fakeComments: integer("fake_comments").default(0),
	fakeLikes: integer("fake_likes").default(0),
	fakeFollowers: integer("fake_followers").default(0),
	lastInjected: timestamp("last_injected", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_fake_data_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("aegis_fake_data_profiles_user_id_key").on(table.userId),
]);

export const aegisBehaviorInterferences = pgTable("aegis_behavior_interferences", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	interferenceType: varchar("interference_type", { length: 50 }).notNull(),
	params: jsonb(),
	result: varchar({ length: 20 }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_behavior_interferences_time").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_behavior_interferences_type").using("btree", table.interferenceType.asc().nullsLast().op("text_ops")),
	index("idx_behavior_interferences_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const aegisAdvancedAnalysisLogs = pgTable("aegis_advanced_analysis_logs", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	riskScore: numeric("risk_score", { precision: 5, scale:  2 }).default('0'),
	riskLevel: varchar("risk_level", { length: 20 }),
	finalDecision: varchar("final_decision", { length: 20 }),
	details: jsonb(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_advanced_logs_time").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_advanced_logs_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const onlineUsers = pgTable("online_users", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	lastHeartbeat: timestamp("last_heartbeat", { mode: 'string' }).defaultNow().notNull(),
	userAgent: text("user_agent"),
	ipAddress: text("ip_address"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_online_users_heartbeat").using("btree", table.lastHeartbeat.asc().nullsLast().op("timestamp_ops")),
	index("idx_online_users_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("online_users_user_id_key").on(table.userId),
]);

export const postViews = pgTable("post_views", {
	id: serial().primaryKey().notNull(),
	postId: integer("post_id").notNull(),
	userId: integer("user_id").notNull(),
	viewedAt: timestamp("viewed_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_post_views_post").using("btree", table.postId.asc().nullsLast().op("int4_ops")),
	index("idx_post_views_time").using("btree", table.viewedAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_post_views_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("post_views_post_id_user_id_key").on(table.postId, table.userId),
]);

export const aegisContentLogs = pgTable("aegis_content_logs", {
	id: serial().primaryKey().notNull(),
	type: varchar({ length: 20 }).notNull(),
	userId: integer("user_id").notNull(),
	postId: integer("post_id"),
	title: text(),
	contentPreview: text("content_preview"),
	riskLevel: varchar("risk_level", { length: 20 }).notNull(),
	riskScore: integer("risk_score").default(0),
	detectionResult: jsonb("detection_result"),
	action: varchar({ length: 20 }).default('allow'),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_aegis_content_logs_user").using("btree", table.userId.asc().nullsLast().op("int4_ops"), table.createdAt.asc().nullsLast().op("int4_ops")),
]);

export const aegisContentDetections = pgTable("aegis_content_detections", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id"),
	contentPreview: text("content_preview"),
	riskLevel: varchar("risk_level", { length: 20 }).notNull(),
	riskScore: integer("risk_score").default(0),
	detectionResult: jsonb("detection_result"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
});

export const chatMessages = pgTable("chat_messages", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	content: text(),
	voiceUrl: text("voice_url"),
	voiceDuration: integer("voice_duration"),
	replyToId: integer("reply_to_id"),
	replyToContent: text("reply_to_content"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_chat_messages_reply").using("btree", table.replyToId.asc().nullsLast().op("int4_ops")),
	index("idx_chat_messages_time").using("btree", table.createdAt.desc().nullsFirst().op("timestamp_ops")),
	index("idx_chat_messages_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "chat_messages_user_id_fkey"
		}).onDelete("cascade"),
]);

export const chatReads = pgTable("chat_reads", {
	id: serial().primaryKey().notNull(),
	messageId: integer("message_id").notNull(),
	userId: integer("user_id").notNull(),
	readAt: timestamp("read_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_chat_reads_message").using("btree", table.messageId.asc().nullsLast().op("int4_ops")),
	index("idx_chat_reads_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.messageId],
			foreignColumns: [chatMessages.id],
			name: "chat_reads_message_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "chat_reads_user_id_fkey"
		}).onDelete("cascade"),
	unique("chat_reads_message_id_user_id_key").on(table.messageId, table.userId),
]);

export const musicTracks = pgTable("music_tracks", {
	id: serial().primaryKey().notNull(),
	title: varchar({ length: 255 }).notNull(),
	artist: varchar({ length: 255 }),
	duration: integer().default(0),
	fileKey: varchar("file_key", { length: 500 }).notNull(),
	fileSize: integer("file_size").default(0),
	uploaderId: integer("uploader_id").notNull(),
	uploaderName: varchar("uploader_name", { length: 255 }),
	playCount: integer("play_count").default(0),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_music_tracks_active").using("btree", table.isActive.asc().nullsLast().op("bool_ops")),
	index("idx_music_tracks_uploader").using("btree", table.uploaderId.asc().nullsLast().op("int4_ops")),
]);

export const musicFavorites = pgTable("music_favorites", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	trackId: integer("track_id").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_music_favorites_track").using("btree", table.trackId.asc().nullsLast().op("int4_ops")),
	index("idx_music_favorites_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("music_favorites_user_id_track_id_key").on(table.userId, table.trackId),
]);

export const musicDisclaimerAgreements = pgTable("music_disclaimer_agreements", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	agreedAt: timestamp("agreed_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("music_disclaimer_agreements_user_id_key").on(table.userId),
]);

export const musicGlobalState = pgTable("music_global_state", {
	id: integer().default(1).primaryKey().notNull(),
	currentTrackId: integer("current_track_id"),
	isPlaying: boolean("is_playing").default(false),
	startedAt: timestamp("started_at", { mode: 'string' }),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	check("single_row", sql`id = 1`),
]);

export const postVideos = pgTable("post_videos", {
	id: serial().primaryKey().notNull(),
	postId: integer("post_id").notNull(),
	videoKey: varchar("video_key", { length: 255 }).notNull(),
	videoUrl: text("video_url"),
	thumbnailKey: varchar("thumbnail_key", { length: 255 }),
	thumbnailUrl: text("thumbnail_url"),
	duration: integer().default(0),
	width: integer().default(0),
	height: integer().default(0),
	fileSize: integer("file_size").default(0),
	displayOrder: integer("display_order").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_post_videos_post").using("btree", table.postId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.postId],
			foreignColumns: [posts.id],
			name: "post_videos_post_id_fkey"
		}).onDelete("cascade"),
]);

export const postMentions = pgTable("post_mentions", {
	id: serial().primaryKey().notNull(),
	postId: integer("post_id").notNull(),
	userId: integer("user_id").notNull(),
	mentionedBy: integer("mentioned_by").notNull(),
	isRead: boolean("is_read").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_post_mentions_by").using("btree", table.mentionedBy.asc().nullsLast().op("int4_ops")),
	index("idx_post_mentions_post").using("btree", table.postId.asc().nullsLast().op("int4_ops")),
	index("idx_post_mentions_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.mentionedBy],
			foreignColumns: [users.id],
			name: "post_mentions_mentioned_by_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.postId],
			foreignColumns: [posts.id],
			name: "post_mentions_post_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "post_mentions_user_id_fkey"
		}).onDelete("cascade"),
	unique("post_mentions_post_id_user_id_key").on(table.postId, table.userId),
]);

export const topics = pgTable("topics", {
	id: serial().primaryKey().notNull(),
	name: varchar({ length: 100 }).notNull(),
	description: text(),
	coverImageKey: varchar("cover_image_key", { length: 255 }),
	coverImageUrl: text("cover_image_url"),
	creatorId: integer("creator_id").notNull(),
	postCount: integer("post_count").default(0),
	followCount: integer("follow_count").default(0),
	isHot: boolean("is_hot").default(false),
	isOfficial: boolean("is_official").default(false),
	status: varchar({ length: 20 }).default('active'),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_topics_creator").using("btree", table.creatorId.asc().nullsLast().op("int4_ops")),
	index("idx_topics_hot").using("btree", table.isHot.asc().nullsLast().op("bool_ops"), table.postCount.desc().nullsFirst().op("bool_ops")),
	index("idx_topics_name").using("btree", table.name.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.creatorId],
			foreignColumns: [users.id],
			name: "topics_creator_id_fkey"
		}).onDelete("set null"),
	unique("topics_name_key").on(table.name),
]);

export const postTopics = pgTable("post_topics", {
	id: serial().primaryKey().notNull(),
	postId: integer("post_id").notNull(),
	topicId: integer("topic_id").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_post_topics_post").using("btree", table.postId.asc().nullsLast().op("int4_ops")),
	index("idx_post_topics_topic").using("btree", table.topicId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.postId],
			foreignColumns: [posts.id],
			name: "post_topics_post_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.topicId],
			foreignColumns: [topics.id],
			name: "post_topics_topic_id_fkey"
		}).onDelete("cascade"),
	unique("post_topics_post_id_topic_id_key").on(table.postId, table.topicId),
]);

export const polls = pgTable("polls", {
	id: serial().primaryKey().notNull(),
	postId: integer("post_id").notNull(),
	question: varchar({ length: 500 }).notNull(),
	pollType: varchar("poll_type", { length: 20 }).default('single'),
	allowCustomOption: boolean("allow_custom_option").default(false),
	isAnonymous: boolean("is_anonymous").default(false),
	showResultsBeforeVote: boolean("show_results_before_vote").default(false),
	maxChoices: integer("max_choices").default(1),
	totalVotes: integer("total_votes").default(0),
	endsAt: timestamp("ends_at", { mode: 'string' }),
	status: varchar({ length: 20 }).default('active'),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_polls_post").using("btree", table.postId.asc().nullsLast().op("int4_ops")),
	index("idx_polls_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.postId],
			foreignColumns: [posts.id],
			name: "polls_post_id_fkey"
		}).onDelete("cascade"),
]);

export const pollOptions = pgTable("poll_options", {
	id: serial().primaryKey().notNull(),
	pollId: integer("poll_id").notNull(),
	optionText: varchar("option_text", { length: 200 }).notNull(),
	optionImageKey: varchar("option_image_key", { length: 255 }),
	optionImageUrl: text("option_image_url"),
	voteCount: integer("vote_count").default(0),
	displayOrder: integer("display_order").default(0),
	isCustom: boolean("is_custom").default(false),
	createdBy: integer("created_by"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_poll_options_order").using("btree", table.pollId.asc().nullsLast().op("int4_ops"), table.displayOrder.asc().nullsLast().op("int4_ops")),
	index("idx_poll_options_poll").using("btree", table.pollId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "poll_options_created_by_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.pollId],
			foreignColumns: [polls.id],
			name: "poll_options_poll_id_fkey"
		}).onDelete("cascade"),
]);

export const pollVotes = pgTable("poll_votes", {
	id: serial().primaryKey().notNull(),
	pollId: integer("poll_id").notNull(),
	optionId: integer("option_id").notNull(),
	userId: integer("user_id").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_poll_votes_option").using("btree", table.optionId.asc().nullsLast().op("int4_ops")),
	index("idx_poll_votes_poll").using("btree", table.pollId.asc().nullsLast().op("int4_ops")),
	index("idx_poll_votes_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.optionId],
			foreignColumns: [pollOptions.id],
			name: "poll_votes_option_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.pollId],
			foreignColumns: [polls.id],
			name: "poll_votes_poll_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "poll_votes_user_id_fkey"
		}).onDelete("cascade"),
	unique("poll_votes_poll_id_user_id_option_id_key").on(table.pollId, table.optionId, table.userId),
]);

export const oauthBindingDisplay = pgTable("oauth_binding_display", {
	id: serial().primaryKey().notNull(),
	bindingId: integer("binding_id").notNull(),
	displayData: jsonb("display_data").default({}).notNull(),
	displayLayout: varchar("display_layout", { length: 16 }).default('compact'),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	foreignKey({
			columns: [table.bindingId],
			foreignColumns: [oauthBindings.id],
			name: "oauth_binding_display_binding_id_fkey"
		}).onDelete("cascade"),
	unique("oauth_binding_display_binding_id_key").on(table.bindingId),
]);

export const activationCheckins = pgTable("activation_checkins", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	checkinDate: date("checkin_date").notNull(),
	codeId: integer("code_id"),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("idx_activation_checkins_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("uq_activation_checkins_user_date").on(table.userId, table.checkinDate),
]);

export const channelProCertifications = pgTable("channel_pro_certifications", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	certType: varchar("cert_type", { length: 50 }).notNull(),
	certIcon: varchar("cert_icon", { length: 100 }),
	certText: varchar("cert_text", { length: 50 }),
	certifiedBy: integer("certified_by").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	foreignKey({
			columns: [table.channelId],
			foreignColumns: [channelPro.id],
			name: "channel_pro_certifications_channel_id_fkey"
		}).onDelete("cascade"),
	unique("channel_pro_certifications_channel_id_key").on(table.channelId),
]);

export const gameRaceRooms = pgTable("game_race_rooms", {
	id: serial().primaryKey().notNull(),
	gameId: integer("game_id").notNull(),
	roomCode: varchar("room_code", { length: 8 }).notNull(),
	status: varchar({ length: 16 }).default('open').notNull(),
	hostUserId: integer("host_user_id").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_race_rooms_game").using("btree", table.gameId.asc().nullsLast().op("int4_ops")),
	unique("game_race_rooms_room_code_key").on(table.roomCode),
]);

export const gameRaceMembers = pgTable("game_race_members", {
	id: serial().primaryKey().notNull(),
	roomId: integer("room_id").notNull(),
	userId: integer("user_id").notNull(),
	username: varchar({ length: 64 }).default('').notNull(),
	meters: integer().default(0).notNull(),
	maxMeters: integer("max_meters").default(0).notNull(),
	finished: boolean().default(false).notNull(),
	lastSeen: timestamp("last_seen", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_race_members_room").using("btree", table.roomId.asc().nullsLast().op("int4_ops")),
	unique("uq_race_member").on(table.roomId, table.userId),
]);

export const gameUgcCodes = pgTable("game_ugc_codes", {
	id: serial().primaryKey().notNull(),
	gameId: integer("game_id").notNull(),
	userId: integer("user_id").notNull(),
	username: varchar({ length: 64 }).default('').notNull(),
	kind: varchar({ length: 8 }).default('level').notNull(),
	name: varchar({ length: 64 }).default('').notNull(),
	code: text().notNull(),
	downloads: integer().default(0).notNull(),
	likes: integer().default(0).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_ugc_codes_game").using("btree", table.gameId.asc().nullsLast().op("int4_ops")),
]);

export const appClients = pgTable("app_clients", {
	id: serial().primaryKey().notNull(),
	appId: varchar("app_id", { length: 64 }).notNull(),
	appSecret: varchar("app_secret", { length: 128 }).notNull(),
	name: varchar({ length: 128 }).default('').notNull(),
	status: varchar({ length: 16 }).default('active').notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	unique("app_clients_app_id_key").on(table.appId),
]);

export const appNonceRecords = pgTable("app_nonce_records", {
	nonce: varchar({ length: 80 }).primaryKey().notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const appActivationLogs = pgTable("app_activation_logs", {
	id: serial().primaryKey().notNull(),
	codeId: integer("code_id"),
	userId: integer("user_id"),
	action: varchar({ length: 24 }).notNull(),
	success: boolean().default(true).notNull(),
	appId: varchar("app_id", { length: 64 }),
	ip: varchar({ length: 64 }),
	detail: varchar({ length: 255 }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("idx_app_activation_logs_action").using("btree", table.action.asc().nullsLast().op("text_ops")),
	index("idx_app_activation_logs_code").using("btree", table.codeId.asc().nullsLast().op("int4_ops")),
]);

export const activationCodes = pgTable("activation_codes", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	code: varchar({ length: 20 }).notNull(),
	codeHash: varchar("code_hash", { length: 64 }).notNull(),
	feature: varchar({ length: 64 }).default('default').notNull(),
	status: varchar({ length: 16 }).default('active').notNull(),
	checkinDate: date("checkin_date").notNull(),
	lockedAt: timestamp("locked_at", { mode: 'string' }),
	lockExpiresAt: timestamp("lock_expires_at", { mode: 'string' }),
	operationTokenHash: varchar("operation_token_hash", { length: 64 }),
	operationId: varchar("operation_id", { length: 128 }),
	releasedCount: integer("released_count").default(0).notNull(),
	redeemCount: integer("redeem_count").default(0).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	redeemedAt: timestamp("redeemed_at", { mode: 'string' }),
}, (table) => [
	index("idx_activation_codes_date").using("btree", table.checkinDate.asc().nullsLast().op("date_ops")),
	index("idx_activation_codes_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_activation_codes_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("activation_codes_code_key").on(table.code),
	unique("activation_codes_code_hash_key").on(table.codeHash),
]);

export const gameReviews = pgTable("game_reviews", {
	id: serial().primaryKey().notNull(),
	gameId: integer("game_id").notNull(),
	userId: integer("user_id").notNull(),
	content: text().notNull(),
	rating: integer().default(5),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_game_reviews_game").using("btree", table.gameId.asc().nullsLast().op("int4_ops")),
	unique("game_reviews_game_id_user_id_key").on(table.gameId, table.userId),
]);

export const games = pgTable("games", {
	id: serial().primaryKey().notNull(),
	slug: varchar({ length: 80 }).notNull(),
	name: varchar({ length: 60 }).notNull(),
	description: text().default(''),
	category: varchar({ length: 20 }).default('casual'),
	coverUrl: text("cover_url").default(''),
	gameType: varchar("game_type", { length: 20 }).default('html5'),
	fileKey: text("file_key").default(''),
	fileSize: integer("file_size").default(0),
	scanReport: jsonb("scan_report"),
	version: varchar({ length: 20 }).default('1.0.0'),
	status: varchar({ length: 20 }).default('pending'),
	reviewNote: text("review_note").default(''),
	reviewedBy: integer("reviewed_by"),
	reviewedAt: timestamp("reviewed_at", { mode: 'string' }),
	developerId: integer("developer_id").notNull(),
	developerName: varchar("developer_name", { length: 100 }).default(''),
	priceCoins: integer("price_coins").default(0),
	playCount: integer("play_count").default(0),
	likeCount: integer("like_count").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	publishedAt: timestamp("published_at", { mode: 'string' }),
	builtinKey: varchar("builtin_key", { length: 40 }).default(''),
}, (table) => [
	index("idx_games_category").using("btree", table.category.asc().nullsLast().op("text_ops")),
	index("idx_games_developer").using("btree", table.developerId.asc().nullsLast().op("int4_ops")),
	index("idx_games_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	unique("games_slug_key").on(table.slug),
]);

export const reports = pgTable("reports", {
	id: serial().primaryKey().notNull(),
	reportType: varchar("report_type", { length: 20 }).notNull(),
	targetId: integer("target_id").notNull(),
	reporterId: integer("reporter_id").notNull(),
	reason: varchar({ length: 30 }).notNull(),
	customReason: text("custom_reason"),
	description: text(),
	evidenceUrls: jsonb("evidence_urls"),
	status: varchar({ length: 30 }).default('pending').notNull(),
	handledBy: integer("handled_by"),
	handledAt: timestamp("handled_at", { mode: 'string' }),
	actionTaken: text("action_taken"),
	adminNote: text("admin_note"),
	isAnonymous: boolean("is_anonymous").default(false),
	isPeerReview: boolean("is_peer_review").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("reports_created_at_idx").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("reports_report_type_idx").using("btree", table.reportType.asc().nullsLast().op("text_ops")),
	index("reports_reporter_id_idx").using("btree", table.reporterId.asc().nullsLast().op("int4_ops")),
	index("reports_status_idx").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("reports_target_id_idx").using("btree", table.targetId.asc().nullsLast().op("int4_ops")),
]);

export const appeals = pgTable("appeals", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	appealType: varchar("appeal_type", { length: 30 }).notNull(),
	relatedReportId: integer("related_report_id"),
	relatedRestrictionId: integer("related_restriction_id"),
	relatedActionId: integer("related_action_id"),
	title: varchar({ length: 200 }).notNull(),
	statement: text().notNull(),
	evidenceUrls: jsonb("evidence_urls"),
	status: varchar({ length: 30 }).default('submitted').notNull(),
	handledBy: integer("handled_by"),
	handledAt: timestamp("handled_at", { mode: 'string' }),
	decision: text(),
	adminNote: text("admin_note"),
	isPeerReview: boolean("is_peer_review").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("appeals_appeal_type_idx").using("btree", table.appealType.asc().nullsLast().op("text_ops")),
	index("appeals_created_at_idx").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("appeals_status_idx").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("appeals_user_id_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const jurors = pgTable("jurors", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	status: varchar({ length: 20 }).default('active').notNull(),
	applicationReason: text("application_reason"),
	approvedAt: timestamp("approved_at", { mode: 'string' }),
	approvedBy: integer("approved_by"),
	totalReviews: integer("total_reviews").default(0),
	correctVotes: integer("correct_votes").default(0),
	consecutiveCorrect: integer("consecutive_correct").default(0),
	streakRecord: integer("streak_record").default(0),
	credibilityScore: integer("credibility_score").default(100),
	expertise: jsonb(),
	preferences: jsonb(),
	lastActiveAt: timestamp("last_active_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("jurors_credibility_score_idx").using("btree", table.credibilityScore.asc().nullsLast().op("int4_ops")),
	index("jurors_status_idx").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("jurors_user_id_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("jurors_user_id_key").on(table.userId),
]);

export const reviewTasks = pgTable("review_tasks", {
	id: serial().primaryKey().notNull(),
	taskType: varchar("task_type", { length: 30 }).notNull(),
	relatedReportId: integer("related_report_id"),
	relatedAppealId: integer("related_appeal_id"),
	title: varchar({ length: 200 }).notNull(),
	description: text(),
	plaintiffStatement: text("plaintiff_statement"),
	defendantStatement: text("defendant_statement"),
	evidence: jsonb(),
	rules: jsonb(),
	status: varchar({ length: 30 }).default('draft').notNull(),
	recruitmentStartsAt: timestamp("recruitment_starts_at", { mode: 'string' }),
	reviewStartsAt: timestamp("review_starts_at", { mode: 'string' }),
	reviewEndsAt: timestamp("review_ends_at", { mode: 'string' }),
	finalResult: varchar("final_result", { length: 30 }),
	voteCounts: jsonb("vote_counts"),
	totalVotes: integer("total_votes").default(0),
	resultJustification: text("result_justification"),
	createdBy: integer("created_by"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("review_tasks_created_at_idx").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("review_tasks_status_idx").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("review_tasks_task_type_idx").using("btree", table.taskType.asc().nullsLast().op("text_ops")),
]);

export const jurorAssignments = pgTable("juror_assignments", {
	id: serial().primaryKey().notNull(),
	taskId: integer("task_id").notNull(),
	jurorId: integer("juror_id").notNull(),
	assignedAt: timestamp("assigned_at", { mode: 'string' }).defaultNow(),
	acceptedAt: timestamp("accepted_at", { mode: 'string' }),
	declinedAt: timestamp("declined_at", { mode: 'string' }),
	declinedReason: text("declined_reason"),
	isRecused: boolean("is_recused").default(false),
	recusalReason: text("recusal_reason"),
	votedAt: timestamp("voted_at", { mode: 'string' }),
	vote: varchar({ length: 30 }),
	reasoning: text(),
	comments: text(),
	agreedWithResult: boolean("agreed_with_result"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("juror_assignments_juror_id_idx").using("btree", table.jurorId.asc().nullsLast().op("int4_ops")),
	index("juror_assignments_task_id_idx").using("btree", table.taskId.asc().nullsLast().op("int4_ops")),
	index("juror_assignments_vote_idx").using("btree", table.vote.asc().nullsLast().op("text_ops")),
]);

export const jurorApplications = pgTable("juror_applications", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	motivation: text().notNull(),
	relevantExperience: text("relevant_experience"),
	understanding: text().notNull(),
	eligibility: jsonb(),
	quizScore: integer("quiz_score"),
	quizAnswers: jsonb("quiz_answers"),
	status: varchar({ length: 20 }).default('pending').notNull(),
	reviewedBy: integer("reviewed_by"),
	reviewedAt: timestamp("reviewed_at", { mode: 'string' }),
	reviewNote: text("review_note"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("juror_applications_status_idx").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("juror_applications_user_id_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const mklUserProfiles = pgTable("mkl_user_profiles", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	interestEmbedding: jsonb("interest_embedding"),
	activeHours: jsonb("active_hours"),
	deviceType: varchar("device_type", { length: 50 }),
	totalPostsViewed: integer("total_posts_viewed").default(0),
	totalLikes: integer("total_likes").default(0),
	totalComments: integer("total_comments").default(0),
	totalShares: integer("total_shares").default(0),
	averageViewDuration: real("average_view_duration").default(0),
	hasCompletedQuestionnaire: boolean("has_completed_questionnaire").default(false),
	diversityLevel: real("diversity_level").default(0.3),
	explorationRate: real("exploration_rate").default(0.15),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("mkl_user_profiles_user_id_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("mkl_user_profiles_user_id_key").on(table.userId),
]);

export const mklBehaviorLogs = pgTable("mkl_behavior_logs", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	postId: integer("post_id").notNull(),
	actionType: varchar("action_type", { length: 30 }).notNull(),
	viewDuration: real("view_duration"),
	scrollDepth: real("scroll_depth"),
	sessionId: varchar("session_id", { length: 100 }),
	timeOfDay: smallint("time_of_day"),
	dayOfWeek: smallint("day_of_week"),
	wasRecommended: boolean("was_recommended").default(false),
	recommendationPosition: smallint("recommendation_position"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("mkl_behavior_logs_action_type_idx").using("btree", table.actionType.asc().nullsLast().op("text_ops")),
	index("mkl_behavior_logs_created_at_idx").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("mkl_behavior_logs_user_post_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops"), table.postId.asc().nullsLast().op("int4_ops")),
]);

export const mklContentFeatures = pgTable("mkl_content_features", {
	id: serial().primaryKey().notNull(),
	postId: integer("post_id").notNull(),
	contentEmbedding: jsonb("content_embedding"),
	titleKeywords: jsonb("title_keywords"),
	contentKeywords: jsonb("content_keywords"),
	categories: jsonb(),
	topics: jsonb(),
	hasImage: boolean("has_image").default(false),
	hasVideo: boolean("has_video").default(false),
	imageCount: integer("image_count").default(0),
	textLength: integer("text_length").default(0),
	readabilityScore: real("readability_score"),
	freshnessScore: real("freshness_score").default(1),
	popularityScore: real("popularity_score").default(0.5),
	qualityScore: real("quality_score").default(0.5),
	isColdStart: boolean("is_cold_start").default(true),
	coldStartImpressions: integer("cold_start_impressions").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("mkl_content_features_post_id_idx").using("btree", table.postId.asc().nullsLast().op("int4_ops")),
	unique("mkl_content_features_post_id_key").on(table.postId),
]);

export const mklQuestionnaireAnswers = pgTable("mkl_questionnaire_answers", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	interestedCategories: jsonb("interested_categories"),
	contentLengthPreference: varchar("content_length_preference", { length: 20 }),
	mediaPreference: varchar("media_preference", { length: 20 }),
	interactionLevel: varchar("interaction_level", { length: 20 }),
	typicalUsageTime: jsonb("typical_usage_time"),
	additionalComments: text("additional_comments"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("mkl_questionnaire_answers_user_id_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("mkl_questionnaire_answers_user_id_key").on(table.userId),
]);

export const mklRecommendationCache = pgTable("mkl_recommendation_cache", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	recommendedPostIds: jsonb("recommended_post_ids").notNull(),
	scores: jsonb(),
	recommendationType: varchar("recommendation_type", { length: 30 }),
	modelVersion: varchar("model_version", { length: 50 }),
	expiresAt: timestamp("expires_at", { mode: 'string' }).notNull(),
	isUsed: boolean("is_used").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("mkl_rec_cache_user_expires_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops"), table.expiresAt.asc().nullsLast().op("int4_ops")),
]);

export const mklTrainingData = pgTable("mkl_training_data", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	postId: integer("post_id").notNull(),
	label: smallint().notNull(),
	userFeatures: jsonb("user_features"),
	contentFeatures: jsonb("content_features"),
	contextFeatures: jsonb("context_features"),
	source: varchar({ length: 30 }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("mkl_training_data_created_at_idx").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("mkl_training_data_user_post_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops"), table.postId.asc().nullsLast().op("int4_ops")),
]);

export const userMklSettings = pgTable("user_mkl_settings", {
	userId: integer("user_id").primaryKey().notNull(),
	mklEnabled: boolean("mkl_enabled").default(false),
	questionnaireCompleted: boolean("questionnaire_completed").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
});

export const userInterestQuestionnaire = pgTable("user_interest_questionnaire", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	questionId: varchar("question_id", { length: 50 }).notNull(),
	answer: text().notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("user_interest_questionnaire_user_id_question_id_key").on(table.userId, table.questionId),
]);

export const userInterestVectors = pgTable("user_interest_vectors", {
	userId: integer("user_id").primaryKey().notNull(),
	interestVector: jsonb("interest_vector").notNull(),
	lastUpdated: timestamp("last_updated", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
});

export const mklUserBehaviors = pgTable("mkl_user_behaviors", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	postId: integer("post_id").notNull(),
	behaviorType: varchar("behavior_type", { length: 30 }).notNull(),
	durationSeconds: integer("duration_seconds").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
});

export const postFeatureVectors = pgTable("post_feature_vectors", {
	postId: integer("post_id").primaryKey().notNull(),
	featureVector: text("feature_vector").notNull(),
	categoryId: integer("category_id"),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
});

export const aegisMigLock = pgTable("aegis_mig_lock", {
	id: integer().primaryKey().notNull(),
	lockedAt: timestamp("locked_at", { mode: 'string' }).defaultNow().notNull(),
});

export const mklRecommendationHistory = pgTable("mkl_recommendation_history", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	postId: integer("post_id").notNull(),
	recommendedAt: timestamp("recommended_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	clicked: boolean().default(false),
	position: integer().notNull(),
	modelVersion: varchar("model_version", { length: 20 }).default('v1.0'),
});

export const mklColdStartPool = pgTable("mkl_cold_start_pool", {
	id: serial().primaryKey().notNull(),
	postId: integer("post_id").notNull(),
	addedAt: timestamp("added_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	exposureCount: integer("exposure_count").default(0),
}, (table) => [
	unique("mkl_cold_start_pool_post_id_key").on(table.postId),
]);

export const openAuthorizations = pgTable("open_authorizations", {
	id: serial().primaryKey().notNull(),
	appId: varchar("app_id", { length: 100 }).notNull(),
	userId: integer("user_id").notNull(),
	openid: varchar({ length: 100 }),
	scopes: text().array().default([""]).notNull(),
	status: varchar({ length: 50 }).default('active'),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("open_authorizations_app_id_user_id_key").on(table.appId, table.userId),
]);

export const mklUserPostInteractions = pgTable("mkl_user_post_interactions", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	postId: integer("post_id").notNull(),
	viewDuration: integer("view_duration").default(0),
	liked: boolean().default(false),
	commented: boolean().default(false),
	shared: boolean().default(false),
	bookmarked: boolean().default(false),
	skipped: boolean().default(false),
	interactionScore: real("interaction_score").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	notInterested: boolean("not_interested").default(false),
	recommended: boolean().default(false),
}, (table) => [
	unique("mkl_user_post_interactions_user_id_post_id_key").on(table.userId, table.postId),
]);

export const openDevelopers = pgTable("open_developers", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	email: varchar({ length: 255 }).notNull(),
	phone: varchar({ length: 50 }),
	developerType: varchar("developer_type", { length: 50 }).default('personal').notNull(),
	realName: varchar("real_name", { length: 100 }),
	idCardNumber: varchar("id_card_number", { length: 50 }),
	idCardFront: varchar("id_card_front", { length: 500 }),
	idCardBack: varchar("id_card_back", { length: 500 }),
	companyName: varchar("company_name", { length: 255 }),
	creditCode: varchar("credit_code", { length: 100 }),
	businessLicense: varchar("business_license", { length: 500 }),
	legalPerson: varchar("legal_person", { length: 100 }),
	influencerField: varchar("influencer_field", { length: 100 }),
	portfolioUrl: varchar("portfolio_url", { length: 500 }),
	verifyStatus: varchar("verify_status", { length: 50 }).default('pending').notNull(),
	verifySubmittedAt: timestamp("verify_submitted_at", { mode: 'string' }),
	verifyReviewedAt: timestamp("verify_reviewed_at", { mode: 'string' }),
	verifyReviewedBy: integer("verify_reviewed_by"),
	verifyRejectReason: text("verify_reject_reason"),
	verifiedType: varchar("verified_type", { length: 50 }),
	allowedScopes: text("allowed_scopes").array().default(["RAY['basic_api'::text", "'user_info'::text", "'posts_read'::tex"]),
	dailyQuota: integer("daily_quota").default(1000),
	totalCalls: integer("total_calls").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("open_developers_user_id_key").on(table.userId),
]);

export const openApps = pgTable("open_apps", {
	id: serial().primaryKey().notNull(),
	developerId: integer("developer_id").notNull(),
	appId: varchar("app_id", { length: 100 }).notNull(),
	appSecret: varchar("app_secret", { length: 255 }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	description: text(),
	websiteUrl: varchar("website_url", { length: 500 }),
	callbackUrls: text("callback_urls").array().default([""]).notNull(),
	iconUrl: varchar("icon_url", { length: 500 }),
	appType: varchar("app_type", { length: 50 }).default('web'),
	scopes: text().array().default(["RAY['user:read'::tex"]),
	status: varchar({ length: 50 }).default('approved').notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	foreignKey({
			columns: [table.developerId],
			foreignColumns: [openDevelopers.id],
			name: "open_apps_developer_id_fkey"
		}),
	unique("open_apps_app_id_key").on(table.appId),
]);

export const openAuthCodes = pgTable("open_auth_codes", {
	id: serial().primaryKey().notNull(),
	code: varchar({ length: 255 }).notNull(),
	appId: varchar("app_id", { length: 100 }).notNull(),
	userId: integer("user_id").notNull(),
	redirectUri: varchar("redirect_uri", { length: 500 }).notNull(),
	scopes: text().array().default([""]).notNull(),
	expiresAt: timestamp("expires_at", { mode: 'string' }).notNull(),
	used: boolean().default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("open_auth_codes_code_key").on(table.code),
]);

export const openTokens = pgTable("open_tokens", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	appId: varchar("app_id", { length: 100 }).notNull(),
	openid: varchar({ length: 100 }),
	accessToken: varchar("access_token", { length: 255 }).notNull(),
	refreshToken: varchar("refresh_token", { length: 255 }),
	scopes: text().array().default([""]).notNull(),
	accessTokenExpiresAt: timestamp("access_token_expires_at", { mode: 'string' }).notNull(),
	refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { mode: 'string' }),
	lastUsedAt: timestamp("last_used_at", { mode: 'string' }),
	revoked: boolean().default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("open_tokens_access_token_key").on(table.accessToken),
	unique("open_tokens_refresh_token_key").on(table.refreshToken),
]);

export const openApiLogs = pgTable("open_api_logs", {
	id: serial().primaryKey().notNull(),
	appId: varchar("app_id", { length: 100 }).notNull(),
	userId: integer("user_id"),
	endpoint: varchar({ length: 255 }).notNull(),
	method: varchar({ length: 10 }).notNull(),
	statusCode: integer("status_code").notNull(),
	responseTimeMs: integer("response_time_ms"),
	ipAddress: varchar("ip_address", { length: 50 }),
	errorMessage: text("error_message"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
});

export const openAppDailyStats = pgTable("open_app_daily_stats", {
	id: serial().primaryKey().notNull(),
	appId: varchar("app_id", { length: 100 }).notNull(),
	date: date().notNull(),
	totalCalls: integer("total_calls").default(0),
	totalErrors: integer("total_errors").default(0),
	avgResponseTimeMs: integer("avg_response_time_ms").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("open_app_daily_stats_app_id_date_key").on(table.appId, table.date),
]);

export const oauthApplications = pgTable("oauth_applications", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	name: varchar({ length: 100 }).notNull(),
	description: text(),
	iconUrl: varchar("icon_url", { length: 500 }),
	clientId: varchar("client_id", { length: 64 }).notNull(),
	clientSecret: varchar("client_secret", { length: 128 }).notNull(),
	redirectUris: jsonb("redirect_uris").notNull(),
	scopes: jsonb().notNull(),
	status: varchar({ length: 20 }).default('active').notNull(),
	homepageUrl: varchar("homepage_url", { length: 500 }),
	privacyPolicyUrl: varchar("privacy_policy_url", { length: 500 }),
	termsOfServiceUrl: varchar("terms_of_service_url", { length: 500 }),
	isVerified: boolean("is_verified").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("oauth_applications_client_id_idx").using("btree", table.clientId.asc().nullsLast().op("text_ops")),
	index("oauth_applications_status_idx").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("oauth_applications_user_id_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("oauth_applications_client_id_key").on(table.clientId),
]);

export const oauthAuthorizationCodes = pgTable("oauth_authorization_codes", {
	id: serial().primaryKey().notNull(),
	code: varchar({ length: 128 }).notNull(),
	applicationId: integer("application_id").notNull(),
	userId: integer("user_id").notNull(),
	redirectUri: varchar("redirect_uri", { length: 500 }).notNull(),
	scopes: jsonb().notNull(),
	state: varchar({ length: 256 }),
	codeChallenge: varchar("code_challenge", { length: 128 }),
	codeChallengeMethod: varchar("code_challenge_method", { length: 10 }),
	used: boolean().default(false),
	expiresAt: timestamp("expires_at", { mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("oauth_authorization_codes_application_id_idx").using("btree", table.applicationId.asc().nullsLast().op("int4_ops")),
	index("oauth_authorization_codes_code_idx").using("btree", table.code.asc().nullsLast().op("text_ops")),
	index("oauth_authorization_codes_expires_at_idx").using("btree", table.expiresAt.asc().nullsLast().op("timestamp_ops")),
	index("oauth_authorization_codes_user_id_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("oauth_authorization_codes_code_key").on(table.code),
]);

export const oauthAccessTokens = pgTable("oauth_access_tokens", {
	id: serial().primaryKey().notNull(),
	accessToken: varchar("access_token", { length: 256 }).notNull(),
	refreshToken: varchar("refresh_token", { length: 256 }),
	applicationId: integer("application_id").notNull(),
	userId: integer("user_id").notNull(),
	scopes: jsonb().notNull(),
	expiresAt: timestamp("expires_at", { mode: 'string' }).notNull(),
	refreshExpiresAt: timestamp("refresh_expires_at", { mode: 'string' }),
	revoked: boolean().default(false),
	revokedAt: timestamp("revoked_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("oauth_access_tokens_access_token_idx").using("btree", table.accessToken.asc().nullsLast().op("text_ops")),
	index("oauth_access_tokens_application_id_idx").using("btree", table.applicationId.asc().nullsLast().op("int4_ops")),
	index("oauth_access_tokens_expires_at_idx").using("btree", table.expiresAt.asc().nullsLast().op("timestamp_ops")),
	index("oauth_access_tokens_refresh_token_idx").using("btree", table.refreshToken.asc().nullsLast().op("text_ops")),
	index("oauth_access_tokens_user_id_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("oauth_access_tokens_access_token_key").on(table.accessToken),
	unique("oauth_access_tokens_refresh_token_key").on(table.refreshToken),
]);

export const oauthAuthorizations = pgTable("oauth_authorizations", {
	id: serial().primaryKey().notNull(),
	applicationId: integer("application_id").notNull(),
	userId: integer("user_id").notNull(),
	scopes: jsonb().notNull(),
	revoked: boolean().default(false),
	lastUsedAt: timestamp("last_used_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("oauth_authorizations_application_user_id_idx").using("btree", table.applicationId.asc().nullsLast().op("int4_ops"), table.userId.asc().nullsLast().op("int4_ops")),
	index("oauth_authorizations_user_id_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("oauth_authorizations_application_id_user_id_key").on(table.applicationId, table.userId),
]);

export const plugins = pgTable("plugins", {
	id: serial().primaryKey().notNull(),
	slug: varchar({ length: 100 }).notNull(),
	name: varchar({ length: 200 }).notNull(),
	description: text().notNull(),
	longDescription: text("long_description"),
	authorId: integer("author_id").notNull(),
	category: varchar({ length: 50 }).default('other').notNull(),
	type: varchar({ length: 20 }).default('free').notNull(),
	price: integer().default(0).notNull(),
	iconUrl: varchar("icon_url", { length: 500 }),
	coverUrl: varchar("cover_url", { length: 500 }),
	screenshots: jsonb(),
	version: varchar({ length: 20 }).default('1.0.0').notNull(),
	minAppVersion: varchar("min_app_version", { length: 20 }),
	status: varchar({ length: 20 }).default('draft').notNull(),
	downloadCount: integer("download_count").default(0),
	purchaseCount: integer("purchase_count").default(0),
	ratingAvg: numeric("rating_avg", { precision: 3, scale:  2 }).default('0'),
	ratingCount: integer("rating_count").default(0),
	permissions: jsonb().default([]),
	hooks: jsonb().default([]),
	tags: jsonb().default([]),
	homepageUrl: varchar("homepage_url", { length: 500 }),
	repositoryUrl: varchar("repository_url", { length: 500 }),
	supportUrl: varchar("support_url", { length: 500 }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
	publishedAt: timestamp("published_at", { mode: 'string' }),
}, (table) => [
	index("idx_plugins_author").using("btree", table.authorId.asc().nullsLast().op("int4_ops")),
	index("idx_plugins_category").using("btree", table.category.asc().nullsLast().op("text_ops")),
	index("idx_plugins_slug").using("btree", table.slug.asc().nullsLast().op("text_ops")),
	index("idx_plugins_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_plugins_type").using("btree", table.type.asc().nullsLast().op("text_ops")),
	unique("plugins_slug_key").on(table.slug),
]);

export const pluginVersions = pgTable("plugin_versions", {
	id: serial().primaryKey().notNull(),
	pluginId: integer("plugin_id").notNull(),
	version: varchar({ length: 20 }).notNull(),
	changelog: text(),
	codeMain: text("code_main"),
	codeHtml: text("code_html"),
	codeCss: text("code_css"),
	codeConfig: jsonb("code_config"),
	fileAssets: jsonb("file_assets"),
	status: varchar({ length: 20 }).default('draft').notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	reviewedAt: timestamp("reviewed_at", { mode: 'string' }),
	reviewedBy: integer("reviewed_by"),
	reviewNote: text("review_note"),
}, (table) => [
	index("idx_plugin_versions_plugin").using("btree", table.pluginId.asc().nullsLast().op("int4_ops")),
	index("idx_plugin_versions_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	unique("plugin_versions_plugin_id_version_key").on(table.pluginId, table.version),
]);

export const pluginPurchases = pgTable("plugin_purchases", {
	id: serial().primaryKey().notNull(),
	pluginId: integer("plugin_id").notNull(),
	userId: integer("user_id").notNull(),
	price: integer().notNull(),
	authorEarning: integer("author_earning").notNull(),
	platformFee: integer("platform_fee").notNull(),
	purchasedAt: timestamp("purchased_at", { mode: 'string' }).defaultNow(),
	refundedAt: timestamp("refunded_at", { mode: 'string' }),
}, (table) => [
	index("idx_plugin_purchases_plugin").using("btree", table.pluginId.asc().nullsLast().op("int4_ops")),
	index("idx_plugin_purchases_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("plugin_purchases_plugin_id_user_id_key").on(table.pluginId, table.userId),
]);

export const pluginReviews = pgTable("plugin_reviews", {
	id: serial().primaryKey().notNull(),
	pluginId: integer("plugin_id").notNull(),
	userId: integer("user_id").notNull(),
	rating: integer().notNull(),
	content: text(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_plugin_reviews_plugin").using("btree", table.pluginId.asc().nullsLast().op("int4_ops")),
	index("idx_plugin_reviews_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("plugin_reviews_plugin_id_user_id_key").on(table.pluginId, table.userId),
	check("plugin_reviews_rating_check", sql`(rating >= 1) AND (rating <= 5)`),
]);

export const pluginApis = pgTable("plugin_apis", {
	id: serial().primaryKey().notNull(),
	pluginId: integer("plugin_id").notNull(),
	apiName: varchar("api_name", { length: 200 }).notNull(),
	description: text(),
	isPublic: boolean("is_public").default(true),
	callCount: integer("call_count").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_plugin_apis_name").using("btree", table.apiName.asc().nullsLast().op("text_ops")),
	index("idx_plugin_apis_plugin").using("btree", table.pluginId.asc().nullsLast().op("int4_ops")),
	unique("plugin_apis_plugin_id_api_name_key").on(table.pluginId, table.apiName),
]);

export const pluginHooks = pgTable("plugin_hooks", {
	id: serial().primaryKey().notNull(),
	pluginId: integer("plugin_id").notNull(),
	hookType: varchar("hook_type", { length: 100 }).notNull(),
	priority: integer().default(100),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_plugin_hooks_plugin").using("btree", table.pluginId.asc().nullsLast().op("int4_ops")),
	index("idx_plugin_hooks_type").using("btree", table.hookType.asc().nullsLast().op("text_ops")),
]);

export const pluginPermissions = pgTable("plugin_permissions", {
	id: serial().primaryKey().notNull(),
	pluginId: integer("plugin_id").notNull(),
	permission: varchar({ length: 50 }).notNull(),
	reason: text().notNull(),
	status: varchar({ length: 20 }).default('pending').notNull(),
	reviewedBy: integer("reviewed_by"),
	reviewedAt: timestamp("reviewed_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_plugin_perms_plugin").using("btree", table.pluginId.asc().nullsLast().op("int4_ops")),
	index("idx_plugin_perms_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	unique("plugin_permissions_plugin_id_permission_key").on(table.pluginId, table.permission),
]);

export const pluginLogs = pgTable("plugin_logs", {
	id: serial().primaryKey().notNull(),
	pluginId: integer("plugin_id").notNull(),
	level: varchar({ length: 20 }).notNull(),
	message: text().notNull(),
	data: jsonb(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_plugin_logs_created").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_plugin_logs_level").using("btree", table.level.asc().nullsLast().op("text_ops")),
	index("idx_plugin_logs_plugin").using("btree", table.pluginId.asc().nullsLast().op("int4_ops")),
]);

export const userInstalledPlugins = pgTable("user_installed_plugins", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	pluginId: integer("plugin_id").notNull(),
	version: varchar({ length: 20 }).notNull(),
	settings: jsonb().default({}),
	isEnabled: boolean("is_enabled").default(true),
	installedAt: timestamp("installed_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_user_installed_plugin").using("btree", table.pluginId.asc().nullsLast().op("int4_ops")),
	index("idx_user_installed_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("user_installed_plugins_user_id_plugin_id_key").on(table.userId, table.pluginId),
]);

export const docSections = pgTable("doc_sections", {
	id: serial().primaryKey().notNull(),
	categoryId: integer("category_id"),
	slug: varchar({ length: 100 }).notNull(),
	name: varchar({ length: 200 }).notNull(),
	description: text(),
	icon: varchar({ length: 50 }),
	parentId: integer("parent_id"),
	sortOrder: integer("sort_order").default(0),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_doc_sections_category").using("btree", table.categoryId.asc().nullsLast().op("int4_ops")),
	index("idx_doc_sections_parent").using("btree", table.parentId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.categoryId],
			foreignColumns: [docCategories.id],
			name: "doc_sections_category_id_fkey"
		}),
	foreignKey({
			columns: [table.parentId],
			foreignColumns: [table.id],
			name: "doc_sections_parent_id_fkey"
		}),
	unique("doc_sections_category_id_slug_key").on(table.categoryId, table.slug),
]);

export const tournamentBettingConfig = pgTable("tournament_betting_config", {
	id: serial().primaryKey().notNull(),
	tournamentId: integer("tournament_id").notNull(),
	enabled: boolean().default(false),
	minBet: integer("min_bet").default(10),
	maxBet: integer("max_bet").default(10000),
	lockMinutesBefore: integer("lock_minutes_before").default(5),
	oddsMode: varchar("odds_mode", { length: 20 }).default('auto'),
	commissionRate: integer("commission_rate").default(5),
	currencyName: varchar("currency_name", { length: 50 }).default('积分'),
	allowLiveBetting: boolean("allow_live_betting").default(false),
	maxBettersPerMatch: integer("max_betters_per_match").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("tournament_betting_config_tournament_id_key").on(table.tournamentId),
]);

export const tournamentParticipants = pgTable("tournament_participants", {
	id: serial().primaryKey().notNull(),
	tournamentId: integer("tournament_id").notNull(),
	userId: integer("user_id").notNull(),
	seed: integer(),
	groupLabel: varchar("group_label", { length: 5 }),
	status: varchar({ length: 20 }).default('registered'),
	wins: integer().default(0),
	losses: integer().default(0),
	draws: integer().default(0),
	points: integer().default(0),
	scoreDiff: integer("score_diff").default(0),
	registeredAt: timestamp("registered_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	teamName: varchar("team_name", { length: 100 }),
	teamLogo: text("team_logo"),
	teamId: integer("team_id"),
	isCaptain: boolean("is_captain").default(false),
	gameAccountId: varchar("game_account_id", { length: 100 }),
	kdaStats: text("kda_stats"),
}, (table) => [
	index("idx_tp_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_tp_tournament").using("btree", table.tournamentId.asc().nullsLast().op("int4_ops")),
	index("idx_tp_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("tournament_participants_tournament_id_user_id_key").on(table.tournamentId, table.userId),
]);

export const aegisRateLimits = pgTable("aegis_rate_limits", {
	bucketKey: varchar("bucket_key", { length: 200 }).primaryKey().notNull(),
	windowStart: timestamp("window_start", { mode: 'string' }).notNull(),
	count: integer().default(0).notNull(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
});

export const aegisConfig = pgTable("aegis_config", {
	key: varchar({ length: 100 }).primaryKey().notNull(),
	value: jsonb().notNull(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
});

export const aegisAuditLogs = pgTable("aegis_audit_logs", {
	id: serial().primaryKey().notNull(),
	adminId: integer("admin_id"),
	action: varchar({ length: 60 }).notNull(),
	targetType: varchar("target_type", { length: 40 }),
	targetValue: varchar("target_value", { length: 200 }),
	detail: jsonb(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("aegis_audit_created_idx").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
]);

export const aegisBlacklist = pgTable("aegis_blacklist", {
	id: serial().primaryKey().notNull(),
	listType: varchar("list_type", { length: 20 }).default('blacklist').notNull(),
	targetType: varchar("target_type", { length: 20 }).default('user').notNull(),
	targetValue: varchar("target_value", { length: 200 }).notNull(),
	scope: varchar({ length: 40 }).default('all').notNull(),
	reason: text(),
	expiresAt: timestamp("expires_at", { mode: 'string' }),
	createdBy: integer("created_by"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	isPermanent: boolean("is_permanent").default(false),
}, (table) => [
	index("aegis_blacklist_target_idx").using("btree", table.listType.asc().nullsLast().op("text_ops"), table.targetType.asc().nullsLast().op("text_ops"), table.targetValue.asc().nullsLast().op("text_ops")),
	index("idx_blacklist_expires").using("btree", table.expiresAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_blacklist_type").using("btree", table.listType.asc().nullsLast().op("text_ops")),
]);

export const activationMigLock = pgTable("activation_mig_lock", {
	id: integer().primaryKey().notNull(),
	lockedAt: timestamp("locked_at", { mode: 'string' }).defaultNow().notNull(),
});

export const announcementReads = pgTable("announcement_reads", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	announcementId: integer("announcement_id").notNull(),
	readAt: timestamp("read_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_announcement_reads_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.announcementId],
			foreignColumns: [announcements.id],
			name: "announcement_reads_announcement_id_fkey"
		}).onDelete("cascade"),
	unique("announcement_reads_user_id_announcement_id_key").on(table.userId, table.announcementId),
]);

export const docs = pgTable("docs", {
	id: serial().primaryKey().notNull(),
	categoryId: integer("category_id"),
	sectionId: integer("section_id"),
	slug: varchar({ length: 100 }).notNull(),
	title: varchar({ length: 300 }).notNull(),
	content: text(),
	contentType: varchar("content_type", { length: 20 }).default('markdown'),
	authorId: integer("author_id"),
	sortOrder: integer("sort_order").default(0),
	isActive: boolean("is_active").default(true),
	views: integer().default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_docs_category").using("btree", table.categoryId.asc().nullsLast().op("int4_ops")),
	index("idx_docs_section").using("btree", table.sectionId.asc().nullsLast().op("int4_ops")),
	index("idx_docs_slug").using("btree", table.slug.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.categoryId],
			foreignColumns: [docCategories.id],
			name: "docs_category_id_fkey"
		}),
	foreignKey({
			columns: [table.sectionId],
			foreignColumns: [docSections.id],
			name: "docs_section_id_fkey"
		}),
	unique("docs_category_id_section_id_slug_key").on(table.categoryId, table.sectionId, table.slug),
]);

export const docCategories = pgTable("doc_categories", {
	id: serial().primaryKey().notNull(),
	slug: varchar({ length: 100 }).notNull(),
	name: varchar({ length: 200 }).notNull(),
	description: text(),
	icon: varchar({ length: 50 }),
	parentId: integer("parent_id"),
	sortOrder: integer("sort_order").default(0),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_doc_categories_parent").using("btree", table.parentId.asc().nullsLast().op("int4_ops")),
	index("idx_doc_categories_slug").using("btree", table.slug.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.parentId],
			foreignColumns: [table.id],
			name: "doc_categories_parent_id_fkey"
		}),
	unique("doc_categories_slug_key").on(table.slug),
]);

export const channelGroups = pgTable("channel_groups", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	name: varchar({ length: 100 }).notNull(),
	position: integer().default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_channel_groups_channel").using("btree", table.channelId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.channelId],
			foreignColumns: [channels.id],
			name: "channel_groups_channel_id_fkey"
		}).onDelete("cascade"),
]);

export const channelInvites = pgTable("channel_invites", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	code: varchar({ length: 20 }).notNull(),
	createdBy: integer("created_by").notNull(),
	maxUses: integer("max_uses").default(0),
	currentUses: integer("current_uses").default(0),
	expiresAt: timestamp("expires_at", { mode: 'string' }),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_channel_invites_channel").using("btree", table.channelId.asc().nullsLast().op("int4_ops")),
	index("idx_channel_invites_code").using("btree", table.code.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.channelId],
			foreignColumns: [channels.id],
			name: "channel_invites_channel_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "channel_invites_created_by_fkey"
		}).onDelete("cascade"),
	unique("channel_invites_code_key").on(table.code),
]);

export const subChannels = pgTable("sub_channels", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	groupId: integer("group_id"),
	name: varchar({ length: 100 }).notNull(),
	type: varchar({ length: 20 }).default('text').notNull(),
	description: text(),
	position: integer().default(0),
	isPrivate: boolean("is_private").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_sub_channels_channel").using("btree", table.channelId.asc().nullsLast().op("int4_ops")),
	index("idx_sub_channels_group").using("btree", table.groupId.asc().nullsLast().op("int4_ops")),
	index("idx_sub_channels_type").using("btree", table.type.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.channelId],
			foreignColumns: [channels.id],
			name: "sub_channels_channel_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.groupId],
			foreignColumns: [channelGroups.id],
			name: "sub_channels_group_id_fkey"
		}).onDelete("set null"),
]);

export const channelMembers = pgTable("channel_members", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	userId: integer("user_id").notNull(),
	nickname: varchar({ length: 100 }),
	role: varchar({ length: 20 }).default('member'),
	joinedAt: timestamp("joined_at", { mode: 'string' }).defaultNow(),
	lastReadAt: timestamp("last_read_at", { mode: 'string' }),
	isMuted: boolean("is_muted").default(false),
}, (table) => [
	index("idx_channel_members_channel").using("btree", table.channelId.asc().nullsLast().op("int4_ops")),
	index("idx_channel_members_role").using("btree", table.role.asc().nullsLast().op("text_ops")),
	index("idx_channel_members_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.channelId],
			foreignColumns: [channels.id],
			name: "channel_members_channel_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "channel_members_user_id_fkey"
		}).onDelete("cascade"),
	unique("channel_members_channel_id_user_id_key").on(table.channelId, table.userId),
]);

export const channelSettings = pgTable("channel_settings", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	joinFee: integer("join_fee").default(0),
	joinCondition: text("join_condition"),
	requireApproval: boolean("require_approval").default(false),
	maxMembers: integer("max_members"),
	isPublic: boolean("is_public").default(true),
	welcomeMessage: text("welcome_message"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_channel_settings_channel").using("btree", table.channelId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.channelId],
			foreignColumns: [channels.id],
			name: "channel_settings_channel_id_fkey"
		}).onDelete("cascade"),
	unique("channel_settings_channel_id_key").on(table.channelId),
]);

export const channelProSubscriptions = pgTable("channel_pro_subscriptions", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	startedAt: timestamp("started_at", { mode: 'string' }).notNull(),
	expiredAt: timestamp("expired_at", { mode: 'string' }).notNull(),
	monthlyFee: integer("monthly_fee").notNull(),
	status: varchar({ length: 20 }).default('active'),
	lastPaymentAt: timestamp("last_payment_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_channel_pro_sub_channel").using("btree", table.channelId.asc().nullsLast().op("int4_ops")),
	index("idx_channel_pro_sub_expired").using("btree", table.expiredAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_channel_pro_sub_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.channelId],
			foreignColumns: [channels.id],
			name: "channel_pro_subscriptions_channel_id_fkey"
		}).onDelete("cascade"),
]);

export const channelProArrears = pgTable("channel_pro_arrears", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	totalArrears: integer("total_arrears").default(0),
	arrearsMonths: integer("arrears_months").default(0),
	lastCheckAt: timestamp("last_check_at", { mode: 'string' }),
	records: jsonb().default([]),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_channel_pro_arrears_channel").using("btree", table.channelId.asc().nullsLast().op("int4_ops")),
	index("idx_channel_pro_arrears_total").using("btree", table.totalArrears.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.channelId],
			foreignColumns: [channels.id],
			name: "channel_pro_arrears_channel_id_fkey"
		}).onDelete("cascade"),
	unique("channel_pro_arrears_channel_id_key").on(table.channelId),
]);

export const channelProBans = pgTable("channel_pro_bans", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	bannedBy: integer("banned_by").notNull(),
	reason: text().notNull(),
	bannedAt: timestamp("banned_at", { mode: 'string' }).defaultNow(),
	expiredAt: timestamp("expired_at", { mode: 'string' }),
	isPermanent: boolean("is_permanent").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_channel_pro_bans_banned_by").using("btree", table.bannedBy.asc().nullsLast().op("int4_ops")),
	index("idx_channel_pro_bans_channel").using("btree", table.channelId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.bannedBy],
			foreignColumns: [users.id],
			name: "channel_pro_bans_banned_by_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.channelId],
			foreignColumns: [channelPro.id],
			name: "channel_pro_bans_channel_id_fkey"
		}).onDelete("cascade"),
	unique("channel_pro_bans_channel_id_key").on(table.channelId),
]);

export const channelProConfig = pgTable("channel_pro_config", {
	id: serial().primaryKey().notNull(),
	configKey: varchar("config_key", { length: 100 }).notNull(),
	configValue: text("config_value").notNull(),
	description: text(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
	updatedBy: integer("updated_by"),
}, (table) => [
	index("idx_channel_pro_config_key").using("btree", table.configKey.asc().nullsLast().op("text_ops")),
	unique("channel_pro_config_config_key_key").on(table.configKey),
]);

export const channelPosts = pgTable("channel_posts", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	subChannelId: integer("sub_channel_id"),
	userId: integer("user_id").notNull(),
	title: varchar({ length: 255 }).notNull(),
	content: text().notNull(),
	images: text().array(),
	isPinned: boolean("is_pinned").default(false),
	isLocked: boolean("is_locked").default(false),
	viewCount: integer("view_count").default(0),
	likeCount: integer("like_count").default(0),
	commentCount: integer("comment_count").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_channel_posts_channel").using("btree", table.channelId.asc().nullsLast().op("int4_ops")),
	index("idx_channel_posts_created").using("btree", table.createdAt.desc().nullsFirst().op("timestamp_ops")),
	index("idx_channel_posts_sub").using("btree", table.subChannelId.asc().nullsLast().op("int4_ops")),
	index("idx_channel_posts_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.channelId],
			foreignColumns: [channels.id],
			name: "channel_posts_channel_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.subChannelId],
			foreignColumns: [subChannels.id],
			name: "channel_posts_sub_channel_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "channel_posts_user_id_fkey"
		}).onDelete("cascade"),
]);

export const channelPostComments = pgTable("channel_post_comments", {
	id: serial().primaryKey().notNull(),
	postId: integer("post_id").notNull(),
	userId: integer("user_id").notNull(),
	parentId: integer("parent_id"),
	content: text().notNull(),
	likeCount: integer("like_count").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_channel_post_comments_parent").using("btree", table.parentId.asc().nullsLast().op("int4_ops")),
	index("idx_channel_post_comments_post").using("btree", table.postId.asc().nullsLast().op("int4_ops")),
	index("idx_channel_post_comments_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.parentId],
			foreignColumns: [table.id],
			name: "channel_post_comments_parent_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.postId],
			foreignColumns: [channelPosts.id],
			name: "channel_post_comments_post_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "channel_post_comments_user_id_fkey"
		}).onDelete("cascade"),
]);

export const channelProducts = pgTable("channel_products", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	name: varchar({ length: 255 }).notNull(),
	description: text(),
	price: integer().notNull(),
	originalPrice: integer("original_price"),
	stock: integer().default(0),
	soldCount: integer("sold_count").default(0),
	deliveryType: varchar("delivery_type", { length: 20 }).notNull(),
	deliveryContent: jsonb("delivery_content").default([]),
	images: text().array(),
	category: varchar({ length: 100 }),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_channel_products_active").using("btree", table.isActive.asc().nullsLast().op("bool_ops")),
	index("idx_channel_products_category").using("btree", table.category.asc().nullsLast().op("text_ops")),
	index("idx_channel_products_channel").using("btree", table.channelId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.channelId],
			foreignColumns: [channels.id],
			name: "channel_products_channel_id_fkey"
		}).onDelete("cascade"),
]);

export const channelProductOrders = pgTable("channel_product_orders", {
	id: serial().primaryKey().notNull(),
	orderNo: varchar("order_no", { length: 32 }).notNull(),
	productId: integer("product_id").notNull(),
	channelId: integer("channel_id").notNull(),
	buyerId: integer("buyer_id").notNull(),
	channelOwnerId: integer("channel_owner_id").notNull(),
	price: integer().notNull(),
	feeAmount: integer("fee_amount").notNull(),
	ownerAmount: integer("owner_amount").notNull(),
	deliveryContent: text("delivery_content"),
	status: varchar({ length: 20 }).default('paid'),
	paidAt: timestamp("paid_at", { mode: 'string' }),
	deliveredAt: timestamp("delivered_at", { mode: 'string' }),
	refundedAt: timestamp("refunded_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_channel_orders_buyer").using("btree", table.buyerId.asc().nullsLast().op("int4_ops")),
	index("idx_channel_orders_channel").using("btree", table.channelId.asc().nullsLast().op("int4_ops")),
	index("idx_channel_orders_no").using("btree", table.orderNo.asc().nullsLast().op("text_ops")),
	index("idx_channel_orders_product").using("btree", table.productId.asc().nullsLast().op("int4_ops")),
	index("idx_channel_orders_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.buyerId],
			foreignColumns: [users.id],
			name: "channel_product_orders_buyer_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.channelId],
			foreignColumns: [channels.id],
			name: "channel_product_orders_channel_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.channelOwnerId],
			foreignColumns: [users.id],
			name: "channel_product_orders_channel_owner_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [channelProducts.id],
			name: "channel_product_orders_product_id_fkey"
		}).onDelete("cascade"),
	unique("channel_product_orders_order_no_key").on(table.orderNo),
]);

export const channelProductReviews = pgTable("channel_product_reviews", {
	id: serial().primaryKey().notNull(),
	orderId: integer("order_id").notNull(),
	productId: integer("product_id").notNull(),
	userId: integer("user_id").notNull(),
	rating: integer().notNull(),
	content: text(),
	images: text().array(),
	isAnonymous: boolean("is_anonymous").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_channel_reviews_product").using("btree", table.productId.asc().nullsLast().op("int4_ops")),
	index("idx_channel_reviews_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [channelProductOrders.id],
			name: "channel_product_reviews_order_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [channelProducts.id],
			name: "channel_product_reviews_product_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "channel_product_reviews_user_id_fkey"
		}).onDelete("cascade"),
	unique("channel_product_reviews_order_id_key").on(table.orderId),
	check("channel_product_reviews_rating_check", sql`(rating >= 1) AND (rating <= 5)`),
]);

export const coinTransactions = pgTable("coin_transactions", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	type: varchar({ length: 50 }).notNull(),
	amount: integer().notNull(),
	balanceAfter: integer("balance_after").notNull(),
	referenceId: varchar("reference_id", { length: 100 }),
	referenceType: varchar("reference_type", { length: 50 }),
	description: text(),
	feeAmount: integer("fee_amount").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_coin_trans_created").using("btree", table.createdAt.desc().nullsFirst().op("timestamp_ops")),
	index("idx_coin_trans_ref").using("btree", table.referenceId.asc().nullsLast().op("text_ops")),
	index("idx_coin_trans_type").using("btree", table.type.asc().nullsLast().op("text_ops")),
	index("idx_coin_trans_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "coin_transactions_user_id_fkey"
		}).onDelete("cascade"),
]);

export const userFeatureRestrictions = pgTable("user_feature_restrictions", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	featureType: varchar("feature_type", { length: 20 }).notNull(),
	reason: text().notNull(),
	riskLevel: varchar("risk_level", { length: 20 }).default('low').notNull(),
	restrictedAt: timestamp("restricted_at", { mode: 'string' }).defaultNow(),
	expiresAt: timestamp("expires_at", { mode: 'string' }),
	isAuto: boolean("is_auto").default(true),
	createdBy: integer("created_by"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	removedAt: timestamp("removed_at", { mode: 'string' }),
	removedBy: integer("removed_by"),
}, (table) => [
	index("idx_ufrestrictions_expires_at").using("btree", table.expiresAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_ufrestrictions_feature_type").using("btree", table.featureType.asc().nullsLast().op("text_ops")),
	index("idx_ufrestrictions_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const channelProSettings = pgTable("channel_pro_settings", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	entryMode: varchar("entry_mode", { length: 20 }).default('free'),
	entryPrice: integer("entry_price").default(0),
	memberPrice: integer("member_price").default(0),
	memberCanVoice: boolean("member_can_voice").default(true),
	memberBadgeName: varchar("member_badge_name", { length: 20 }).default('VIP'),
	memberBadgeColor: varchar("member_badge_color", { length: 20 }).default('#111111'),
	readReceiptMode: varchar("read_receipt_mode", { length: 20 }).default('off'),
	defaultChatInterval: integer("default_chat_interval").default(0),
	memberChatInterval: integer("member_chat_interval").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("channel_pro_settings_channel_id_key").on(table.channelId),
]);

export const channelPro = pgTable("channel_pro", {
	id: serial().primaryKey().notNull(),
	ownerId: integer("owner_id").notNull(),
	name: varchar({ length: 50 }).notNull(),
	description: text(),
	logoUrl: varchar("logo_url", { length: 500 }),
	backgroundUrl: varchar("background_url", { length: 500 }),
	version: varchar({ length: 20 }).default('standard'),
	isActive: boolean("is_active").default(true),
	isPaused: boolean("is_paused").default(false),
	memberCount: integer("member_count").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	expiredAt: timestamp("expired_at", { mode: 'string' }),
	proMaxExpiredAt: timestamp("pro_max_expired_at", { mode: 'string' }),
}, (table) => [
	index("idx_channel_pro_owner").using("btree", table.ownerId.asc().nullsLast().op("int4_ops")),
]);

export const channelProGlobalSettings = pgTable("channel_pro_global_settings", {
	id: integer().default(1).primaryKey().notNull(),
	createPrice: integer("create_price").default(55),
	defaultMonthlyPrice: integer("default_monthly_price").default(35),
	proMaxPrice: integer("pro_max_price").default(100),
	entryFeeRate: integer("entry_fee_rate").default(10),
	memberFeeRate: integer("member_fee_rate").default(10),
	shopFeeRate: integer("shop_fee_rate").default(15),
	maxMembersStandard: integer("max_members_standard").default(500),
	maxMembersProMax: integer("max_members_pro_max").default(0),
	maxAdminsStandard: integer("max_admins_standard").default(5),
	maxAdminsProMax: integer("max_admins_pro_max").default(0),
	maxBoardsStandard: integer("max_boards_standard").default(10),
	maxBoardsProMax: integer("max_boards_pro_max").default(0),
	maxChatsStandard: integer("max_chats_standard").default(5),
	maxChatsProMax: integer("max_chats_pro_max").default(0),
	maxProductsStandard: integer("max_products_standard").default(20),
	maxProductsProMax: integer("max_products_pro_max").default(0),
	maxBlacklistStandard: integer("max_blacklist_standard").default(500),
	maxBlacklistProMax: integer("max_blacklist_pro_max").default(0),
	maxInviteCodesStandard: integer("max_invite_codes_standard").default(50),
	maxInviteCodesProMax: integer("max_invite_codes_pro_max").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	check("single_row", sql`id = 1`),
]);

export const channelProAdmins = pgTable("channel_pro_admins", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	userId: integer("user_id").notNull(),
	role: varchar({ length: 20 }).default('admin'),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("channel_pro_admins_channel_id_user_id_key").on(table.channelId, table.userId),
]);

export const channelProMembers = pgTable("channel_pro_members", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	userId: integer("user_id").notNull(),
	nickname: varchar({ length: 50 }),
	isMember: boolean("is_member").default(true),
	memberTierId: integer("member_tier_id"),
	memberExpiredAt: timestamp("member_expired_at", { mode: 'string' }),
	joinedAt: timestamp("joined_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	lastActiveAt: timestamp("last_active_at", { mode: 'string' }),
	role: varchar({ length: 20 }).default('member'),
	memberLevel: integer("member_level").default(0),
	memberTierName: varchar("member_tier_name", { length: 50 }),
	memberBadge: varchar("member_badge", { length: 50 }),
	discountRate: integer("discount_rate").default(0),
}, (table) => [
	index("idx_channel_pro_members_channel").using("btree", table.channelId.asc().nullsLast().op("int4_ops")),
	index("idx_channel_pro_members_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("channel_pro_members_channel_id_user_id_key").on(table.channelId, table.userId),
]);

export const channelProBlacklist = pgTable("channel_pro_blacklist", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	userId: integer("user_id").notNull(),
	reason: text(),
	bannedBy: integer("banned_by").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("channel_pro_blacklist_channel_id_user_id_key").on(table.channelId, table.userId),
]);

export const channelProInviteCodes = pgTable("channel_pro_invite_codes", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	code: varchar({ length: 20 }).notNull(),
	maxUses: integer("max_uses").default(1),
	usedCount: integer("used_count").default(0),
	expiredAt: timestamp("expired_at", { mode: 'string' }),
	createdBy: integer("created_by").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("channel_pro_invite_codes_code_key").on(table.code),
]);

export const channelProBoards = pgTable("channel_pro_boards", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	parentId: integer("parent_id"),
	name: varchar({ length: 50 }).notNull(),
	description: text(),
	icon: varchar({ length: 50 }),
	type: varchar({ length: 20 }).default('text'),
	isMemberOnly: boolean("is_member_only").default(false),
	chatInterval: integer("chat_interval").default(0),
	orderIndex: integer("order_index").default(0),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
});

export const channelProChats = pgTable("channel_pro_chats", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	parentId: integer("parent_id"),
	name: varchar({ length: 50 }).notNull(),
	description: text(),
	icon: varchar({ length: 50 }),
	isMemberOnly: boolean("is_member_only").default(false),
	chatInterval: integer("chat_interval").default(0),
	canVoice: boolean("can_voice").default(true),
	voicePermission: varchar("voice_permission", { length: 20 }).default('member'),
	readReceiptMode: varchar("read_receipt_mode", { length: 20 }).default('off'),
	orderIndex: integer("order_index").default(0),
	isActive: boolean("is_active").default(true),
	memberCount: integer("member_count").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
});

export const channelProMessages = pgTable("channel_pro_messages", {
	id: serial().primaryKey().notNull(),
	chatId: integer("chat_id").notNull(),
	userId: integer("user_id").notNull(),
	content: text(),
	messageType: varchar("message_type", { length: 20 }).default('text'),
	mediaUrl: varchar("media_url", { length: 500 }),
	redPacketId: integer("red_packet_id"),
	replyTo: integer("reply_to"),
	isPinned: boolean("is_pinned").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_channel_pro_messages_chat").using("btree", table.chatId.asc().nullsLast().op("int4_ops")),
]);

export const channelProMessageReads = pgTable("channel_pro_message_reads", {
	id: serial().primaryKey().notNull(),
	messageId: integer("message_id").notNull(),
	userId: integer("user_id").notNull(),
	readAt: timestamp("read_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("channel_pro_message_reads_message_id_user_id_key").on(table.messageId, table.userId),
]);

export const channelProShopProducts = pgTable("channel_pro_shop_products", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	name: varchar({ length: 100 }).notNull(),
	description: text(),
	type: varchar({ length: 20 }).notNull(),
	price: integer().notNull(),
	stock: integer().default(0),
	soldCount: integer("sold_count").default(0),
	coverImage: varchar("cover_image", { length: 500 }),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_channel_pro_products_channel").using("btree", table.channelId.asc().nullsLast().op("int4_ops")),
]);

export const channelProProductKeys = pgTable("channel_pro_product_keys", {
	id: serial().primaryKey().notNull(),
	productId: integer("product_id").notNull(),
	cardKey: text("card_key").notNull(),
	isSold: boolean("is_sold").default(false),
	soldTo: integer("sold_to"),
	soldAt: timestamp("sold_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
});

export const channelProProductImages = pgTable("channel_pro_product_images", {
	id: serial().primaryKey().notNull(),
	productId: integer("product_id").notNull(),
	imageUrl: varchar("image_url", { length: 500 }).notNull(),
	isSold: boolean("is_sold").default(false),
	soldTo: integer("sold_to"),
	soldAt: timestamp("sold_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
});

export const channelProProductLinks = pgTable("channel_pro_product_links", {
	id: serial().primaryKey().notNull(),
	productId: integer("product_id").notNull(),
	linkUrl: text("link_url").notNull(),
	isSold: boolean("is_sold").default(false),
	soldTo: integer("sold_to"),
	soldAt: timestamp("sold_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
});

export const channelProShopOrders = pgTable("channel_pro_shop_orders", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	productId: integer("product_id").notNull(),
	buyerId: integer("buyer_id").notNull(),
	price: integer().notNull(),
	feeRate: integer("fee_rate").default(15),
	feeAmount: integer("fee_amount"),
	sellerAmount: integer("seller_amount"),
	status: varchar({ length: 20 }).default('pending'),
	deliveredContent: text("delivered_content"),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	completedAt: timestamp("completed_at", { mode: 'string' }),
});

export const channelProEarnings = pgTable("channel_pro_earnings", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	type: varchar({ length: 20 }).notNull(),
	amount: integer().notNull(),
	feeAmount: integer("fee_amount"),
	fromUserId: integer("from_user_id"),
	orderId: integer("order_id"),
	description: text(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
});

export const channelProRedPackets = pgTable("channel_pro_red_packets", {
	id: serial().primaryKey().notNull(),
	chatId: integer("chat_id").notNull(),
	senderId: integer("sender_id").notNull(),
	totalAmount: integer("total_amount").notNull(),
	count: integer().notNull(),
	remainCount: integer("remain_count"),
	remainAmount: integer("remain_amount"),
	message: text(),
	expiredAt: timestamp("expired_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_red_packets_chat").using("btree", table.chatId.asc().nullsLast().op("int4_ops")),
]);

export const channelProRedPacketClaims = pgTable("channel_pro_red_packet_claims", {
	id: serial().primaryKey().notNull(),
	redPacketId: integer("red_packet_id").notNull(),
	userId: integer("user_id").notNull(),
	amount: integer().notNull(),
	claimedAt: timestamp("claimed_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_red_packet_claims_packet").using("btree", table.redPacketId.asc().nullsLast().op("int4_ops")),
	index("idx_red_packet_claims_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("channel_pro_red_packet_claims_red_packet_id_user_id_key").on(table.redPacketId, table.userId),
]);

export const channelProBoardPosts = pgTable("channel_pro_board_posts", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	boardId: integer("board_id").notNull(),
	userId: integer("user_id").notNull(),
	content: text().notNull(),
	images: text(),
	likes: integer().default(0),
	commentsCount: integer("comments_count").default(0),
	isPinned: boolean("is_pinned").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_board_posts_board").using("btree", table.boardId.asc().nullsLast().op("int4_ops")),
	index("idx_board_posts_channel").using("btree", table.channelId.asc().nullsLast().op("int4_ops")),
]);

export const channelProBoardPostLikes = pgTable("channel_pro_board_post_likes", {
	id: serial().primaryKey().notNull(),
	postId: integer("post_id").notNull(),
	userId: integer("user_id").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("channel_pro_board_post_likes_post_id_user_id_key").on(table.postId, table.userId),
]);

export const channelProBoardPostComments = pgTable("channel_pro_board_post_comments", {
	id: serial().primaryKey().notNull(),
	postId: integer("post_id").notNull(),
	userId: integer("user_id").notNull(),
	content: text().notNull(),
	replyTo: integer("reply_to"),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_comments_post").using("btree", table.postId.asc().nullsLast().op("int4_ops")),
]);

export const channelProMutes = pgTable("channel_pro_mutes", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	userId: integer("user_id").notNull(),
	mutedBy: integer("muted_by").notNull(),
	reason: text(),
	duration: integer().default(0),
	startTime: timestamp("start_time", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	endTime: timestamp("end_time", { mode: 'string' }),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_mutes_channel").using("btree", table.channelId.asc().nullsLast().op("int4_ops")),
	index("idx_mutes_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("channel_pro_mutes_channel_id_user_id_key").on(table.channelId, table.userId),
]);

export const channelProChatMessages = pgTable("channel_pro_chat_messages", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	chatId: integer("chat_id").notNull(),
	userId: integer("user_id").notNull(),
	content: text().notNull(),
	messageType: varchar("message_type", { length: 20 }).default('text'),
	replyTo: integer("reply_to"),
	mentions: text(),
	imageUrl: text("image_url"),
	isPinned: boolean("is_pinned").default(false),
	isDeleted: boolean("is_deleted").default(false),
	deletedBy: integer("deleted_by"),
	deletedAt: timestamp("deleted_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_chat_messages_chat").using("btree", table.chatId.asc().nullsLast().op("int4_ops")),
	index("idx_chat_messages_created").using("btree", table.createdAt.desc().nullsFirst().op("timestamp_ops")),
]);

export const channelProChatReads = pgTable("channel_pro_chat_reads", {
	id: serial().primaryKey().notNull(),
	chatId: integer("chat_id").notNull(),
	userId: integer("user_id").notNull(),
	lastReadMessageId: integer("last_read_message_id").default(0),
	lastReadAt: timestamp("last_read_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_chat_reads_chat").using("btree", table.chatId.asc().nullsLast().op("int4_ops")),
	unique("channel_pro_chat_reads_chat_id_user_id_key").on(table.chatId, table.userId),
]);

export const channelProChatOnline = pgTable("channel_pro_chat_online", {
	id: serial().primaryKey().notNull(),
	chatId: integer("chat_id").notNull(),
	userId: integer("user_id").notNull(),
	isOnline: boolean("is_online").default(false),
	lastActiveAt: timestamp("last_active_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_chat_online_chat").using("btree", table.chatId.asc().nullsLast().op("int4_ops")),
	unique("channel_pro_chat_online_chat_id_user_id_key").on(table.chatId, table.userId),
]);

export const channelProChatMutes = pgTable("channel_pro_chat_mutes", {
	id: serial().primaryKey().notNull(),
	chatId: integer("chat_id").notNull(),
	userId: integer("user_id").notNull(),
	mutedBy: integer("muted_by").notNull(),
	reason: text(),
	duration: integer().default(0),
	startTime: timestamp("start_time", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	endTime: timestamp("end_time", { mode: 'string' }),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("channel_pro_chat_mutes_chat_id_user_id_key").on(table.chatId, table.userId),
]);

export const channelProMemberTiers = pgTable("channel_pro_member_tiers", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	name: varchar({ length: 20 }).notNull(),
	price: integer().default(0),
	canVoice: boolean("can_voice").default(true),
	badgeColor: varchar("badge_color", { length: 20 }).default('#111111'),
	badgeIcon: varchar("badge_icon", { length: 50 }),
	accessBoardIds: text("access_board_ids"),
	accessChatIds: text("access_chat_ids"),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	tierLevel: integer("tier_level").default(1),
	originalPrice: integer("original_price").default(0),
	durationType: varchar("duration_type", { length: 20 }).default('monthly'),
	canAccessBoards: boolean("can_access_boards").default(true),
	canAccessChats: boolean("can_access_chats").default(true),
	discountRate: integer("discount_rate").default(0),
	muteImmunity: boolean("mute_immunity").default(false),
	prioritySupport: boolean("priority_support").default(false),
	customTitle: boolean("custom_title").default(false),
	isActive: boolean("is_active").default(true),
});

export const channelProMessageRateLimits = pgTable("channel_pro_message_rate_limits", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	userId: integer("user_id").notNull(),
	windowStart: timestamp("window_start", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	messageCount: integer("message_count").default(0),
}, (table) => [
	index("idx_rate_limits_channel_user").using("btree", table.channelId.asc().nullsLast().op("int4_ops"), table.userId.asc().nullsLast().op("int4_ops")),
	unique("channel_pro_message_rate_limi_channel_id_user_id_window_sta_key").on(table.channelId, table.userId, table.windowStart),
]);

export const channelProSpamRules = pgTable("channel_pro_spam_rules", {
	id: serial().primaryKey().notNull(),
	channelId: integer("channel_id").notNull(),
	ruleType: varchar("rule_type", { length: 50 }).notNull(),
	maxValue: integer("max_value").notNull(),
	timeWindow: integer("time_window").default(60),
	autoMuteDuration: integer("auto_mute_duration").default(0),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("channel_pro_spam_rules_channel_id_rule_type_key").on(table.channelId, table.ruleType),
]);

export const novelCategories = pgTable("novel_categories", {
	id: serial().primaryKey().notNull(),
	name: varchar({ length: 50 }).notNull(),
	icon: varchar({ length: 50 }).default('📚'),
	sortOrder: integer("sort_order").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("novel_categories_name_key").on(table.name),
]);

export const novelChapters = pgTable("novel_chapters", {
	id: serial().primaryKey().notNull(),
	novelId: integer("novel_id").notNull(),
	chapterNumber: integer("chapter_number").notNull(),
	title: varchar({ length: 200 }).notNull(),
	content: text(),
	wordCount: integer("word_count").default(0),
	isFree: boolean("is_free").default(true),
	price: integer().default(0),
	isPublished: boolean("is_published").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_chapters_novel").using("btree", table.novelId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.novelId],
			foreignColumns: [novels.id],
			name: "novel_chapters_novel_id_fkey"
		}).onDelete("cascade"),
	unique("novel_chapters_novel_id_chapter_number_key").on(table.novelId, table.chapterNumber),
]);

export const novelBookshelf = pgTable("novel_bookshelf", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	novelId: integer("novel_id").notNull(),
	lastReadChapterId: integer("last_read_chapter_id"),
	lastReadTime: timestamp("last_read_time", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_bookshelf_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.novelId],
			foreignColumns: [novels.id],
			name: "novel_bookshelf_novel_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "novel_bookshelf_user_id_fkey"
		}).onDelete("cascade"),
	unique("novel_bookshelf_user_id_novel_id_key").on(table.userId, table.novelId),
]);

export const tournamentGames = pgTable("tournament_games", {
	id: serial().primaryKey().notNull(),
	name: varchar({ length: 50 }).notNull(),
	displayName: varchar("display_name", { length: 100 }).notNull(),
	icon: varchar({ length: 10 }).default(''),
	description: text(),
	isActive: boolean("is_active").default(true),
	sortOrder: integer("sort_order").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("tournament_games_name_key").on(table.name),
]);

export const novelChapterPurchases = pgTable("novel_chapter_purchases", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	novelId: integer("novel_id").notNull(),
	chapterId: integer("chapter_id").notNull(),
	authorId: integer("author_id").notNull(),
	price: integer().notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_purchases_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.chapterId],
			foreignColumns: [novelChapters.id],
			name: "novel_chapter_purchases_chapter_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.novelId],
			foreignColumns: [novels.id],
			name: "novel_chapter_purchases_novel_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "novel_chapter_purchases_user_id_fkey"
		}).onDelete("cascade"),
	unique("novel_chapter_purchases_user_id_chapter_id_key").on(table.userId, table.chapterId),
]);

export const novelRewards = pgTable("novel_rewards", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	authorId: integer("author_id").notNull(),
	novelId: integer("novel_id").notNull(),
	chapterId: integer("chapter_id"),
	amount: integer().notNull(),
	message: text(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_rewards_author").using("btree", table.authorId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.authorId],
			foreignColumns: [users.id],
			name: "novel_rewards_author_id_fkey"
		}),
	foreignKey({
			columns: [table.chapterId],
			foreignColumns: [novelChapters.id],
			name: "novel_rewards_chapter_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.novelId],
			foreignColumns: [novels.id],
			name: "novel_rewards_novel_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "novel_rewards_user_id_fkey"
		}).onDelete("cascade"),
]);

export const novelComments = pgTable("novel_comments", {
	id: serial().primaryKey().notNull(),
	novelId: integer("novel_id").notNull(),
	chapterId: integer("chapter_id"),
	userId: integer("user_id").notNull(),
	content: text().notNull(),
	parentId: integer("parent_id"),
	likeCount: integer("like_count").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_comments_novel").using("btree", table.novelId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.chapterId],
			foreignColumns: [novelChapters.id],
			name: "novel_comments_chapter_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.novelId],
			foreignColumns: [novels.id],
			name: "novel_comments_novel_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.parentId],
			foreignColumns: [table.id],
			name: "novel_comments_parent_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "novel_comments_user_id_fkey"
		}).onDelete("cascade"),
]);

export const novelAuditRecords = pgTable("novel_audit_records", {
	id: serial().primaryKey().notNull(),
	novelId: integer("novel_id").notNull(),
	action: varchar({ length: 20 }).notNull(),
	reason: text(),
	adminId: integer("admin_id").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	foreignKey({
			columns: [table.adminId],
			foreignColumns: [users.id],
			name: "novel_audit_records_admin_id_fkey"
		}),
	foreignKey({
			columns: [table.novelId],
			foreignColumns: [novels.id],
			name: "novel_audit_records_novel_id_fkey"
		}).onDelete("cascade"),
]);

export const novels = pgTable("novels", {
	id: serial().primaryKey().notNull(),
	title: varchar({ length: 200 }).notNull(),
	cover: text(),
	description: text(),
	authorId: integer("author_id").notNull(),
	categoryId: integer("category_id"),
	tags: text().array().default([""]),
	status: varchar({ length: 20 }).default('ongoing'),
	isPaid: boolean("is_paid").default(false),
	wordCount: integer("word_count").default(0),
	viewCount: integer("view_count").default(0),
	likeCount: integer("like_count").default(0),
	collectionCount: integer("collection_count").default(0),
	auditReason: text("audit_reason"),
	auditedAt: timestamp("audited_at", { mode: 'string' }),
	auditedBy: integer("audited_by"),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	novelStatus: varchar("novel_status", { length: 20 }).default('ongoing'),
	auditRemark: text("audit_remark"),
}, (table) => [
	index("idx_novels_author").using("btree", table.authorId.asc().nullsLast().op("int4_ops")),
	index("idx_novels_category").using("btree", table.categoryId.asc().nullsLast().op("int4_ops")),
	index("idx_novels_novel_status").using("btree", table.novelStatus.asc().nullsLast().op("text_ops")),
	index("idx_novels_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.authorId],
			foreignColumns: [users.id],
			name: "novels_author_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.categoryId],
			foreignColumns: [novelCategories.id],
			name: "novels_category_id_fkey"
		}),
]);

export const themes = pgTable("themes", {
	id: serial().primaryKey().notNull(),
	name: varchar({ length: 100 }).notNull(),
	description: text().notNull(),
	type: varchar({ length: 50 }).notNull(),
	subType: varchar("sub_type", { length: 50 }),
	rarity: varchar({ length: 20 }).notNull(),
	category: varchar({ length: 20 }).notNull(),
	tags: text().array(),
	price: numeric({ precision: 10, scale:  2 }).default('0').notNull(),
	priceTier: varchar("price_tier", { length: 20 }).notNull(),
	creatorId: integer("creator_id").notNull(),
	creatorName: varchar("creator_name", { length: 100 }).notNull(),
	creatorLevel: varchar("creator_level", { length: 20 }).notNull(),
	isOfficial: boolean("is_official").default(false).notNull(),
	reviewStatus: varchar("review_status", { length: 20 }).default('pending').notNull(),
	rejectionReason: text("rejection_reason"),
	reviewedBy: integer("reviewed_by"),
	reviewedAt: timestamp("reviewed_at", { mode: 'string' }),
	metadata: jsonb().notNull(),
	previewUrls: text("preview_urls").array(),
	target: varchar({ length: 100 }),
	version: varchar({ length: 20 }).default('1.0.0').notNull(),
	minAppVersion: varchar("min_app_version", { length: 20 }),
	maxAppVersion: varchar("max_app_version", { length: 20 }),
	downloads: integer().default(0).notNull(),
	purchases: integer().default(0).notNull(),
	rating: numeric({ precision: 3, scale:  2 }).default('0').notNull(),
	ratingCount: integer("rating_count").default(0).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_themes_category").using("btree", table.category.asc().nullsLast().op("text_ops")),
	index("idx_themes_creator").using("btree", table.creatorId.asc().nullsLast().op("int4_ops")),
	index("idx_themes_price").using("btree", table.price.asc().nullsLast().op("numeric_ops")),
	index("idx_themes_rarity").using("btree", table.rarity.asc().nullsLast().op("text_ops")),
	index("idx_themes_review_status").using("btree", table.reviewStatus.asc().nullsLast().op("text_ops")),
	index("idx_themes_type").using("btree", table.type.asc().nullsLast().op("text_ops")),
]);

export const aiLayoutPreferences = pgTable("ai_layout_preferences", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	elementId: varchar("element_id", { length: 64 }).notNull(),
	action: varchar({ length: 32 }).notNull(),
	scope: varchar({ length: 16 }).default('permanent').notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("ai_layout_preferences_user_id_element_id_key").on(table.userId, table.elementId),
]);

export const themeReviews = pgTable("theme_reviews", {
	id: serial().primaryKey().notNull(),
	themeId: integer("theme_id").notNull(),
	userId: integer("user_id").notNull(),
	userName: varchar("user_name", { length: 100 }).notNull(),
	rating: integer().notNull(),
	comment: text(),
	images: text().array(),
	usageScenario: text("usage_scenario"),
	helpfulCount: integer("helpful_count").default(0).notNull(),
	creatorReply: jsonb("creator_reply"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("theme_reviews_theme_idx").using("btree", table.themeId.asc().nullsLast().op("int4_ops")),
	index("theme_reviews_user_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const themeFavorites = pgTable("theme_favorites", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	themeId: integer("theme_id").notNull(),
	folderName: varchar("folder_name", { length: 50 }),
	priceAlertEnabled: boolean("price_alert_enabled").default(false).notNull(),
	alertPrice: numeric("alert_price", { precision: 10, scale:  2 }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("theme_favorites_theme_idx").using("btree", table.themeId.asc().nullsLast().op("int4_ops")),
	index("theme_favorites_user_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const themeCombinations = pgTable("theme_combinations", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	name: varchar({ length: 100 }).notNull(),
	description: text(),
	themeIds: integer("theme_ids").array().notNull(),
	isDefault: boolean("is_default").default(false).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("theme_combinations_user_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const redeemCodes = pgTable("redeem_codes", {
	id: serial().primaryKey().notNull(),
	code: varchar({ length: 64 }).notNull(),
	type: varchar({ length: 32 }).notNull(),
	amount: integer().notNull(),
	maxUses: integer("max_uses").default(1).notNull(),
	usedCount: integer("used_count").default(0).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	expiresAt: timestamp("expires_at", { mode: 'string' }),
	createdBy: integer("created_by").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
	description: text(),
	themeId: integer("theme_id"),
	metadata: jsonb().default({}),
}, (table) => [
	index("idx_redeem_codes_code").using("btree", table.code.asc().nullsLast().op("text_ops")),
	unique("redeem_codes_code_key").on(table.code),
	check("redeem_codes_type_check", sql`(type)::text = ANY ((ARRAY['coins'::character varying, 'theme'::character varying, 'contribution_points'::character varying])::text[])`),
]);

export const redeemRecords = pgTable("redeem_records", {
	id: serial().primaryKey().notNull(),
	codeId: integer("code_id").notNull(),
	userId: integer("user_id").notNull(),
	redeemedAt: timestamp("redeemed_at", { mode: 'string' }).defaultNow().notNull(),
	rewardType: varchar("reward_type", { length: 32 }).notNull(),
	rewardAmount: integer("reward_amount").notNull(),
	rewardDetails: jsonb("reward_details").default({}),
}, (table) => [
	index("idx_redeem_records_code_id").using("btree", table.codeId.asc().nullsLast().op("int4_ops")),
	index("idx_redeem_records_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.codeId],
			foreignColumns: [redeemCodes.id],
			name: "redeem_records_code_id_fkey"
		}).onDelete("cascade"),
]);

export const themeOwnership = pgTable("theme_ownership", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	themeId: integer("theme_id").notNull(),
	source: varchar({ length: 50 }).default('purchase').notNull(),
	acquiredAt: timestamp("acquired_at", { mode: 'string' }).defaultNow().notNull(),
	expiresAt: timestamp("expires_at", { mode: 'string' }),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_theme_ownership_active").using("btree", table.userId.asc().nullsLast().op("int4_ops"), table.isActive.asc().nullsLast().op("bool_ops")),
	index("idx_theme_ownership_theme_id").using("btree", table.themeId.asc().nullsLast().op("int4_ops")),
	index("idx_theme_ownership_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("theme_ownership_user_id_theme_id_key").on(table.userId, table.themeId),
]);

export const aiConversations = pgTable("ai_conversations", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	conversationId: varchar("conversation_id", { length: 64 }).notNull(),
	title: varchar({ length: 200 }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_ai_conversations_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const themeEquipments = pgTable("theme_equipments", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	themeId: integer("theme_id").notNull(),
	ownershipId: integer("ownership_id"),
	target: varchar({ length: 50 }).default('desktop').notNull(),
	priority: integer().default(0).notNull(),
	equippedAt: timestamp("equipped_at", { mode: 'string' }).defaultNow().notNull(),
	unequippedAt: timestamp("unequipped_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_theme_equipments_ownership").using("btree", table.ownershipId.asc().nullsLast().op("int4_ops")),
	index("idx_theme_equipments_theme_id").using("btree", table.themeId.asc().nullsLast().op("int4_ops")),
	index("idx_theme_equipments_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("theme_equipments_user_id_theme_id_target_key").on(table.userId, table.themeId, table.target),
]);

export const oauthBindings = pgTable("oauth_bindings", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	appKey: varchar("app_key", { length: 64 }).notNull(),
	accessToken: varchar("access_token", { length: 128 }).notNull(),
	permissions: jsonb().default(["profile"]),
	isActive: boolean("is_active").default(true),
	lastUsedAt: timestamp("last_used_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("oauth_bindings_user_id_app_key_key").on(table.userId, table.appKey),
	unique("oauth_bindings_access_token_key").on(table.accessToken),
]);

export const oauthApps = pgTable("oauth_apps", {
	id: serial().primaryKey().notNull(),
	appName: varchar("app_name", { length: 128 }).notNull(),
	appKey: varchar("app_key", { length: 64 }).notNull(),
	appSecret: varchar("app_secret", { length: 256 }).notNull(),
	appUrl: varchar("app_url", { length: 256 }),
	description: text(),
	permissions: jsonb().default(["profile"]),
	isActive: boolean("is_active").default(true),
	createdBy: integer("created_by"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
	redirectUri: varchar("redirect_uri", { length: 512 }),
	iconUrl: varchar("icon_url", { length: 512 }),
	displayConfig: jsonb("display_config").default({}),
}, (table) => [
	unique("oauth_apps_app_key_key").on(table.appKey),
]);

export const siteNotices = pgTable("site_notices", {
	id: serial().primaryKey().notNull(),
	title: varchar({ length: 255 }).notNull(),
	slug: varchar({ length: 255 }),
	category: varchar({ length: 50 }).default('other').notNull(),
	summary: text(),
	content: text().notNull(),
	coverImage: varchar("cover_image", { length: 500 }),
	attachments: jsonb().default([]),
	pinned: integer().default(0),
	status: integer().default(0),
	authorId: integer("author_id"),
	views: integer().default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
	publishedAt: timestamp("published_at", { mode: 'string' }),
}, (table) => [
	unique("site_notices_slug_key").on(table.slug),
]);

export const paymentOrders = pgTable("payment_orders", {
	id: serial().primaryKey().notNull(),
	orderNo: varchar("order_no", { length: 64 }).notNull(),
	platformOrderNo: varchar("platform_order_no", { length: 64 }),
	userId: integer("user_id").notNull(),
	amount: numeric({ precision: 10, scale:  2 }).notNull(),
	fireCoins: integer("fire_coins").notNull(),
	payType: varchar("pay_type", { length: 20 }).notNull(),
	status: varchar({ length: 20 }).default('pending').notNull(),
	notifyData: text("notify_data"),
	paidAt: timestamp("paid_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	uniqueIndex("idx_payment_orders_order_no").using("btree", table.orderNo.asc().nullsLast().op("text_ops")),
	index("idx_payment_orders_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_payment_orders_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const pendingAuthorizations = pgTable("pending_authorizations", {
	id: serial().primaryKey().notNull(),
	code: varchar({ length: 64 }).notNull(),
	userId: integer("user_id").notNull(),
	appKey: varchar("app_key", { length: 64 }).notNull(),
	permissions: jsonb().default(["profile"]),
	status: varchar({ length: 16 }).default('pending'),
	expiresAt: timestamp("expires_at", { mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	redirectUri: varchar("redirect_uri", { length: 512 }),
	state: varchar({ length: 128 }),
}, (table) => [
	unique("pending_authorizations_code_key").on(table.code),
]);

export const aegisLearningData = pgTable("aegis_learning_data", {
	id: serial().primaryKey().notNull(),
	eventType: varchar("event_type", { length: 50 }).notNull(),
	userId: integer("user_id"),
	features: jsonb().notNull(),
	actionTaken: varchar("action_taken", { length: 30 }).notNull(),
	confidence: numeric({ precision: 5, scale:  4 }),
	wasCorrect: boolean("was_correct"),
	correctedAction: varchar("corrected_action", { length: 30 }),
	reward: numeric({ precision: 10, scale:  4 }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	feedbackAt: timestamp("feedback_at", { mode: 'string' }),
}, (table) => [
	index("idx_aegis_learning_created_at").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_aegis_learning_event_type").using("btree", table.eventType.asc().nullsLast().op("text_ops")),
	index("idx_aegis_learning_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	index("idx_aegis_learning_was_correct").using("btree", table.wasCorrect.asc().nullsLast().op("bool_ops")),
]);

export const siteNoticeReads = pgTable("site_notice_reads", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	noticeId: integer("notice_id").notNull(),
	readAt: timestamp("read_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("site_notice_reads_user_id_notice_id_key").on(table.userId, table.noticeId),
]);

export const aiMessages = pgTable("ai_messages", {
	id: serial().primaryKey().notNull(),
	conversationId: varchar("conversation_id", { length: 64 }).notNull(),
	userId: integer("user_id").notNull(),
	role: varchar({ length: 20 }).notNull(),
	content: text().notNull(),
	toolCalls: jsonb("tool_calls"),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_ai_messages_conv").using("btree", table.conversationId.asc().nullsLast().op("text_ops")),
	index("idx_ai_messages_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const aiDocuments = pgTable("ai_documents", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	filename: varchar({ length: 255 }).notNull(),
	content: text().notNull(),
	fileType: varchar("file_type", { length: 50 }),
	fileSize: integer("file_size"),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_ai_documents_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const tournaments = pgTable("tournaments", {
	id: serial().primaryKey().notNull(),
	title: varchar({ length: 200 }).notNull(),
	description: text(),
	gameId: integer("game_id").notNull(),
	format: varchar({ length: 30 }).default('single_elimination').notNull(),
	status: varchar({ length: 20 }).default('draft').notNull(),
	maxParticipants: integer("max_participants").default(0),
	minParticipants: integer("min_participants").default(2),
	startTime: timestamp("start_time", { mode: 'string' }),
	endTime: timestamp("end_time", { mode: 'string' }),
	registrationDeadline: timestamp("registration_deadline", { mode: 'string' }),
	rules: text(),
	prizePool: varchar("prize_pool", { length: 200 }),
	coverImage: text("cover_image"),
	isFeatured: boolean("is_featured").default(false),
	bettingEnabled: boolean("betting_enabled").default(false),
	autoFormat: boolean("auto_format").default(false),
	groupSize: integer("group_size").default(4),
	bestOf: integer("best_of").default(1),
	thirdPlaceMatch: boolean("third_place_match").default(true),
	createdBy: integer("created_by"),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	tournamentType: varchar("tournament_type", { length: 20 }).default('solo'),
	teamSizeMin: integer("team_size_min").default(1),
	teamSizeMax: integer("team_size_max").default(1),
	teamSource: varchar("team_source", { length: 20 }).default('preset'),
	registrationUrl: varchar("registration_url", { length: 500 }),
	rosterLocked: boolean("roster_locked").default(false),
	rosterLockedAt: timestamp("roster_locked_at", { mode: 'string' }),
	gameRules: text("game_rules"),
	bracketMode: varchar("bracket_mode", { length: 20 }).default('auto'),
	spectatorMode: varchar("spectator_mode", { length: 20 }).default('none'),
	spectatorDelaySeconds: integer("spectator_delay_seconds").default(0),
	accountRegion: varchar("account_region", { length: 100 }),
	mvpVoteHours: integer("mvp_vote_hours").default(24),
	customBadges: text("custom_badges"),
}, (table) => [
	index("idx_tournaments_featured").using("btree", table.isFeatured.asc().nullsLast().op("bool_ops")),
	index("idx_tournaments_game").using("btree", table.gameId.asc().nullsLast().op("int4_ops")),
	index("idx_tournaments_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
]);

export const tournamentBets = pgTable("tournament_bets", {
	id: serial().primaryKey().notNull(),
	matchId: integer("match_id").notNull(),
	userId: integer("user_id").notNull(),
	participantId: integer("participant_id").notNull(),
	amount: integer().notNull(),
	odds: numeric({ precision: 10, scale:  2 }).default('1.50').notNull(),
	status: varchar({ length: 20 }).default('pending'),
	potentialWin: integer("potential_win").default(0),
	actualWin: integer("actual_win").default(0),
	settledAt: timestamp("settled_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_tb_match").using("btree", table.matchId.asc().nullsLast().op("int4_ops")),
	index("idx_tb_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_tb_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const tournamentNews = pgTable("tournament_news", {
	id: serial().primaryKey().notNull(),
	tournamentId: integer("tournament_id").notNull(),
	title: varchar({ length: 200 }).notNull(),
	content: text(),
	type: varchar({ length: 20 }).default('announcement'),
	isPinned: boolean("is_pinned").default(false),
	createdBy: integer("created_by"),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_tn_tournament").using("btree", table.tournamentId.asc().nullsLast().op("int4_ops")),
]);

export const aegisBehaviorPatterns = pgTable("aegis_behavior_patterns", {
	id: serial().primaryKey().notNull(),
	patternType: varchar("pattern_type", { length: 50 }).notNull(),
	patternData: jsonb("pattern_data").notNull(),
	confidence: numeric({ precision: 5, scale:  4 }).default('0.5'),
	occurrenceCount: integer("occurrence_count").default(1),
	lastSeen: timestamp("last_seen", { mode: 'string' }).defaultNow(),
	isMalicious: boolean("is_malicious").default(false),
	tags: jsonb(),
	modelVersion: varchar("model_version", { length: 20 }).default('1.0'),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_aegis_patterns_confidence").using("btree", table.confidence.asc().nullsLast().op("numeric_ops")),
	index("idx_aegis_patterns_malicious").using("btree", table.isMalicious.asc().nullsLast().op("bool_ops")),
	index("idx_aegis_patterns_type").using("btree", table.patternType.asc().nullsLast().op("text_ops")),
]);

export const aegisModelHistory = pgTable("aegis_model_history", {
	id: serial().primaryKey().notNull(),
	version: varchar({ length: 20 }).notNull(),
	trainingParams: jsonb("training_params"),
	metrics: jsonb(),
	modelPath: varchar("model_path", { length: 500 }),
	isActive: boolean("is_active").default(false),
	trainingDuration: integer("training_duration"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_aegis_model_active").using("btree", table.isActive.asc().nullsLast().op("bool_ops")),
	index("idx_aegis_model_version").using("btree", table.version.asc().nullsLast().op("text_ops")),
]);

export const gamePlayTokens = pgTable("game_play_tokens", {
	id: serial().primaryKey().notNull(),
	token: varchar({ length: 64 }).notNull(),
	gameId: integer("game_id").notNull(),
	userId: integer("user_id").notNull(),
	expiresAt: timestamp("expires_at", { mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_game_play_tokens_game").using("btree", table.gameId.asc().nullsLast().op("int4_ops")),
	index("idx_game_play_tokens_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("game_play_tokens_token_key").on(table.token),
]);

export const tournamentMatches = pgTable("tournament_matches", {
	id: serial().primaryKey().notNull(),
	tournamentId: integer("tournament_id").notNull(),
	round: integer().default(1).notNull(),
	matchNumber: integer("match_number").default(1).notNull(),
	stage: varchar({ length: 30 }).default('bracket'),
	groupLabel: varchar("group_label", { length: 5 }),
	participant1Id: integer("participant1_id"),
	participant2Id: integer("participant2_id"),
	winnerId: integer("winner_id"),
	loserId: integer("loser_id"),
	score1: integer().default(0),
	score2: integer().default(0),
	status: varchar({ length: 20 }).default('pending'),
	scheduledAt: timestamp("scheduled_at", { mode: 'string' }),
	completedAt: timestamp("completed_at", { mode: 'string' }),
	bestOf: integer("best_of").default(1),
	nextMatchId: integer("next_match_id"),
	nextMatchSlot: integer("next_match_slot"),
	isThirdPlace: boolean("is_third_place").default(false),
	bracketPosition: integer("bracket_position").default(0),
	mapName: varchar("map_name", { length: 100 }),
	mvpUserId: integer("mvp_user_id"),
	gameDetails: text("game_details"),
}, (table) => [
	index("idx_tm_participant1").using("btree", table.participant1Id.asc().nullsLast().op("int4_ops")),
	index("idx_tm_participant2").using("btree", table.participant2Id.asc().nullsLast().op("int4_ops")),
	index("idx_tm_round").using("btree", table.tournamentId.asc().nullsLast().op("int4_ops"), table.round.asc().nullsLast().op("int4_ops")),
	index("idx_tm_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_tm_tournament").using("btree", table.tournamentId.asc().nullsLast().op("int4_ops")),
]);

export const commentLikes = pgTable("comment_likes", {
	id: serial().primaryKey().notNull(),
	commentId: integer("comment_id").notNull(),
	userId: integer("user_id").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("comment_likes_comment_id_user_id_key").on(table.commentId, table.userId),
]);

export const clientDevices = pgTable("client_devices", {
	id: serial().primaryKey().notNull(),
	deviceId: varchar("device_id", { length: 255 }).notNull(),
	platform: varchar({ length: 50 }).default('android'),
	clientToken: varchar("client_token", { length: 255 }),
	appVersion: varchar("app_version", { length: 50 }),
	osVersion: varchar("os_version", { length: 50 }),
	deviceModel: varchar("device_model", { length: 100 }),
	deviceBrand: varchar("device_brand", { length: 100 }),
	screenWidth: integer("screen_width"),
	screenHeight: integer("screen_height"),
	userId: integer("user_id"),
	ipAddress: varchar("ip_address", { length: 50 }),
	userAgent: text("user_agent"),
	isActive: boolean("is_active").default(true),
	lastActiveAt: timestamp("last_active_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("client_devices_device_id_key").on(table.deviceId),
]);

export const shareCodes = pgTable("share_codes", {
	id: serial().primaryKey().notNull(),
	code: varchar({ length: 7 }).notNull(),
	creatorId: integer("creator_id").notNull(),
	type: varchar({ length: 20 }).default('payment').notNull(),
	targetType: varchar("target_type", { length: 20 }),
	targetId: integer("target_id"),
	fireCoinsAmount: integer("fire_coins_amount").default(0),
	contributionPointsAmount: integer("contribution_points_amount").default(0),
	maxUses: integer("max_uses").default(1),
	currentUses: integer("current_uses").default(0),
	status: varchar({ length: 20 }).default('active'),
	description: text(),
	expiresAt: timestamp("expires_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	contentHtml: text("content_html"),
	contentMarkdown: text("content_markdown"),
	contentText: text("content_text"),
	redPacketTotal: integer("red_packet_total").default(0),
	redPacketCount: integer("red_packet_count").default(0),
	redPacketRemaining: integer("red_packet_remaining").default(0),
}, (table) => [
	index("idx_share_codes_code").using("btree", table.code.asc().nullsLast().op("text_ops")),
	index("idx_share_codes_creator").using("btree", table.creatorId.asc().nullsLast().op("int4_ops")),
	index("idx_share_codes_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_share_codes_type").using("btree", table.type.asc().nullsLast().op("text_ops")),
	unique("share_codes_code_key").on(table.code),
]);

export const shareCodeRedemptions = pgTable("share_code_redemptions", {
	id: serial().primaryKey().notNull(),
	shareCodeId: integer("share_code_id").notNull(),
	redeemerId: integer("redeemer_id").notNull(),
	fireCoinsTransferred: integer("fire_coins_transferred").default(0),
	contributionPointsTransferred: integer("contribution_points_transferred").default(0),
	status: varchar({ length: 20 }).default('completed'),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_scr_redeemer").using("btree", table.redeemerId.asc().nullsLast().op("int4_ops")),
	index("idx_scr_share_code").using("btree", table.shareCodeId.asc().nullsLast().op("int4_ops")),
	uniqueIndex("idx_scr_unique").using("btree", table.shareCodeId.asc().nullsLast().op("int4_ops"), table.redeemerId.asc().nullsLast().op("int4_ops")),
]);

export const systemMails = pgTable("system_mails", {
	id: serial().primaryKey().notNull(),
	senderId: integer("sender_id").notNull(),
	title: varchar({ length: 200 }).notNull(),
	content: text().notNull(),
	mailType: varchar("mail_type", { length: 20 }).default('normal'),
	fireCoinsReward: integer("fire_coins_reward").default(0),
	contributionPointsReward: integer("contribution_points_reward").default(0),
	claimCondition: varchar("claim_condition", { length: 30 }).default('none'),
	conditionTargetType: varchar("condition_target_type", { length: 20 }),
	conditionTargetId: integer("condition_target_id"),
	referencedPostIds: text("referenced_post_ids"),
	referencedAnnouncementIds: text("referenced_announcement_ids"),
	referencedUserIds: text("referenced_user_ids"),
	targetType: varchar("target_type", { length: 20 }).default('all'),
	targetUserIds: text("target_user_ids"),
	status: varchar({ length: 20 }).default('sent'),
	sentAt: timestamp("sent_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_mails_sender").using("btree", table.senderId.asc().nullsLast().op("int4_ops")),
	index("idx_mails_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_mails_type").using("btree", table.mailType.asc().nullsLast().op("text_ops")),
]);

export const userMails = pgTable("user_mails", {
	id: serial().primaryKey().notNull(),
	mailId: integer("mail_id").notNull(),
	userId: integer("user_id").notNull(),
	isRead: boolean("is_read").default(false),
	isClaimed: boolean("is_claimed").default(false),
	claimedAt: timestamp("claimed_at", { mode: 'string' }),
	readAt: timestamp("read_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_um_mail").using("btree", table.mailId.asc().nullsLast().op("int4_ops")),
	index("idx_um_read").using("btree", table.isRead.asc().nullsLast().op("bool_ops")),
	uniqueIndex("idx_um_unique").using("btree", table.mailId.asc().nullsLast().op("int4_ops"), table.userId.asc().nullsLast().op("int4_ops")),
	index("idx_um_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const guidePages = pgTable("guide_pages", {
	id: serial().primaryKey().notNull(),
	title: varchar({ length: 200 }).notNull(),
	slug: varchar({ length: 100 }).notNull(),
	content: text().notNull(),
	summary: varchar({ length: 500 }),
	coverImage: varchar("cover_image", { length: 500 }),
	category: varchar({ length: 50 }).default('guide'),
	tags: varchar({ length: 500 }),
	authorId: integer("author_id").notNull(),
	status: integer().default(0),
	views: integer().default(0),
	allowForumRefs: boolean("allow_forum_refs").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
	publishedAt: timestamp("published_at", { mode: 'string' }),
}, (table) => [
	index("idx_gp_author").using("btree", table.authorId.asc().nullsLast().op("int4_ops")),
	index("idx_gp_category").using("btree", table.category.asc().nullsLast().op("text_ops")),
	index("idx_gp_slug").using("btree", table.slug.asc().nullsLast().op("text_ops")),
	index("idx_gp_status").using("btree", table.status.asc().nullsLast().op("int4_ops")),
	unique("guide_pages_slug_key").on(table.slug),
]);

export const users = pgTable("users", {
	id: serial().primaryKey().notNull(),
	email: varchar({ length: 255 }).notNull(),
	passwordHash: varchar("password_hash", { length: 255 }),
	contributionPoints: integer("contribution_points").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
	banStatus: varchar("ban_status", { length: 20 }).default('active'),
	banReason: text("ban_reason"),
	commentBannedUntil: timestamp("comment_banned_until", { mode: 'string' }),
	githubId: varchar("github_id", { length: 255 }),
	githubUsername: varchar("github_username", { length: 255 }),
	githubAvatarUrl: varchar("github_avatar_url", { length: 500 }),
	qqOpenid: varchar("qq_openid", { length: 255 }),
	wechatOpenid: varchar("wechat_openid", { length: 255 }),
	username: varchar({ length: 255 }),
	experience: integer().default(0),
	lastExperienceDate: date("last_experience_date"),
	bio: text(),
	avatar: text(),
	fireCoins: integer("fire_coins").default(0),
	bannedAt: timestamp("banned_at", { mode: 'string' }),
	bannedUntil: timestamp("banned_until", { mode: 'string' }),
	isVerified: boolean("is_verified").default(false),
	privacyMode: boolean("privacy_mode").default(true),
	nickname: varchar({ length: 255 }),
	avatarUrl: text("avatar_url"),
}, (table) => [
	index("idx_users_email").using("btree", table.email.asc().nullsLast().op("text_ops")),
	unique("users_email_key").on(table.email),
	unique("users_github_id_key").on(table.githubId),
	unique("users_qq_openid_key").on(table.qqOpenid),
	unique("users_wechat_openid_key").on(table.wechatOpenid),
]);

export const aegisWhitelist = pgTable("aegis_whitelist", {
	id: serial().primaryKey().notNull(),
	listType: varchar("list_type", { length: 50 }).notNull(),
	targetValue: text("target_value").notNull(),
	reason: text(),
	createdBy: integer("created_by"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_whitelist_type").using("btree", table.listType.asc().nullsLast().op("text_ops")),
	unique("aegis_whitelist_list_type_target_value_key").on(table.listType, table.targetValue),
]);

export const gameScores = pgTable("game_scores", {
	id: serial().primaryKey().notNull(),
	gameId: integer("game_id").notNull(),
	userId: integer("user_id").notNull(),
	username: varchar({ length: 100 }).default(''),
	score: integer().default(0).notNull(),
	durationSec: integer("duration_sec").default(0),
	playToken: varchar("play_token", { length: 64 }).default(''),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	sessionToken: varchar("session_token", { length: 64 }).default(''),
	certified: boolean().default(false),
	isDebug: boolean("is_debug").default(false),
}, (table) => [
	index("idx_game_scores_game").using("btree", table.gameId.asc().nullsLast().op("int4_ops")),
	index("idx_game_scores_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const resourceFolders = pgTable("resource_folders", {
	id: serial().primaryKey().notNull(),
	name: varchar({ length: 200 }).notNull(),
	description: text().default(''),
	icon: varchar({ length: 50 }).default('folder'),
	parentId: integer("parent_id"),
	sortOrder: integer("sort_order").default(0),
	isPublic: boolean("is_public").default(true),
	createdBy: integer("created_by").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_rf_parent").using("btree", table.parentId.asc().nullsLast().op("int4_ops")),
	index("idx_rf_public").using("btree", table.isPublic.asc().nullsLast().op("bool_ops")),
]);

export const resources = pgTable("resources", {
	id: serial().primaryKey().notNull(),
	folderId: integer("folder_id"),
	name: varchar({ length: 500 }).notNull(),
	description: text().default(''),
	fileKey: varchar("file_key", { length: 1000 }).notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	fileSize: bigint("file_size", { mode: "number" }).default(0),
	fileType: varchar("file_type", { length: 100 }).default(''),
	contentType: varchar("content_type", { length: 200 }).default(''),
	downloadCount: integer("download_count").default(0),
	isPublic: boolean("is_public").default(true),
	createdBy: integer("created_by").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_res_created").using("btree", table.createdAt.desc().nullsFirst().op("timestamp_ops")),
	index("idx_res_folder").using("btree", table.folderId.asc().nullsLast().op("int4_ops")),
	index("idx_res_public").using("btree", table.isPublic.asc().nullsLast().op("bool_ops")),
]);

export const aegisPunishments = pgTable("aegis_punishments", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	punishmentType: varchar("punishment_type", { length: 20 }).default('restrict').notNull(),
	featureKey: varchar("feature_key", { length: 40 }).default('*').notNull(),
	reason: text().notNull(),
	source: varchar({ length: 20 }).default('manual').notNull(),
	ruleCode: varchar("rule_code", { length: 60 }),
	confidence: numeric({ precision: 5, scale:  4 }),
	riskLevel: varchar("risk_level", { length: 20 }).default('low').notNull(),
	startedAt: timestamp("started_at", { mode: 'string' }).defaultNow().notNull(),
	expiresAt: timestamp("expires_at", { mode: 'string' }),
	status: varchar({ length: 20 }).default('active').notNull(),
	revokedAt: timestamp("revoked_at", { mode: 'string' }),
	revokedBy: integer("revoked_by"),
	createdBy: integer("created_by"),
	notified: boolean().default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
	durationHours: integer("duration_hours"),
	notify: boolean().default(false),
}, (table) => [
	index("aegis_punishments_created_idx").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("aegis_punishments_status_expiry_idx").using("btree", table.status.asc().nullsLast().op("text_ops"), table.expiresAt.asc().nullsLast().op("timestamp_ops")),
	index("aegis_punishments_user_feat_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops"), table.featureKey.asc().nullsLast().op("text_ops"), table.status.asc().nullsLast().op("int4_ops")),
]);

export const loginKeys = pgTable("login_keys", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	userKey: varchar("user_key", { length: 5 }).notNull(),
	systemKey: varchar("system_key", { length: 4 }).notNull(),
	label: varchar({ length: 100 }).default('登录密钥'),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	lastUsedAt: timestamp("last_used_at", { mode: 'string' }),
}, (table) => [
	index("idx_login_keys_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("login_keys_user_id_user_key_key").on(table.userId, table.userKey),
]);

export const adStats = pgTable("ad_stats", {
	id: serial().primaryKey().notNull(),
	adId: integer("ad_id").notNull(),
	statDate: date("stat_date").notNull(),
	impressions: integer().default(0),
	clicks: integer().default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	unique("ad_stats_ad_id_stat_date_key").on(table.adId, table.statDate),
]);

export const aegisFeatureRegistry = pgTable("aegis_feature_registry", {
	id: serial().primaryKey().notNull(),
	featureKey: varchar("feature_key", { length: 40 }).notNull(),
	name: varchar({ length: 60 }).notNull(),
	description: text(),
	category: varchar({ length: 30 }).default('content').notNull(),
	apiPatterns: jsonb("api_patterns"),
	enabled: boolean().default(true),
	sortOrder: integer("sort_order").default(0),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("aegis_feature_registry_feature_key_key").on(table.featureKey),
]);

export const aegisEvents = pgTable("aegis_events", {
	id: serial().primaryKey().notNull(),
	eventType: varchar("event_type", { length: 50 }).notNull(),
	ruleCode: varchar("rule_code", { length: 60 }),
	userId: integer("user_id"),
	ip: varchar({ length: 64 }),
	riskLevel: varchar("risk_level", { length: 20 }).default('low').notNull(),
	confidence: numeric({ precision: 5, scale:  4 }),
	title: varchar({ length: 200 }).notNull(),
	payload: jsonb(),
	disposition: varchar({ length: 30 }).default('logged').notNull(),
	punishmentId: integer("punishment_id"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("aegis_events_created_idx").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("aegis_events_level_idx").using("btree", table.riskLevel.asc().nullsLast().op("text_ops")),
	index("aegis_events_user_idx").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const aegisUserProfiles = pgTable("aegis_user_profiles", {
	userId: integer("user_id").primaryKey().notNull(),
	riskScore: integer("risk_score").default(0).notNull(),
	reputationScore: integer("reputation_score").default(50).notNull(),
	stats: jsonb(),
	lastDecayAt: date("last_decay_at"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("aegis_profiles_risk_idx").using("btree", table.riskScore.asc().nullsLast().op("int4_ops")),
]);

export const aegisFalsePositives = pgTable("aegis_false_positives", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	indicatorType: varchar("indicator_type", { length: 50 }).notNull(),
	details: jsonb(),
	confidence: numeric({ precision: 3, scale:  2 }),
	corrected: boolean().default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_false_positives_type").using("btree", table.indicatorType.asc().nullsLast().op("text_ops")),
	index("idx_false_positives_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
]);

export const gameRooms = pgTable("game_rooms", {
	id: serial().primaryKey().notNull(),
	roomCode: varchar("room_code", { length: 8 }).notNull(),
	gameSlug: varchar("game_slug", { length: 80 }).default('gomoku-official').notNull(),
	hostUserId: integer("host_user_id").notNull(),
	status: varchar({ length: 20 }).default('waiting').notNull(),
	board: text().default('').notNull(),
	currentTurn: integer("current_turn"),
	turnStartedAt: timestamp("turn_started_at", { mode: 'string' }),
	winnerId: integer("winner_id"),
	winReason: varchar("win_reason", { length: 30 }).default(''),
	roundNo: integer("round_no").default(1).notNull(),
	rematchHost: boolean("rematch_host").default(false).notNull(),
	rematchGuest: boolean("rematch_guest").default(false).notNull(),
	lastMoveAt: timestamp("last_move_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_game_rooms_code").using("btree", table.roomCode.asc().nullsLast().op("text_ops")),
	index("idx_game_rooms_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	unique("game_rooms_room_code_key").on(table.roomCode),
]);

export const gameRoomPlayers = pgTable("game_room_players", {
	id: serial().primaryKey().notNull(),
	roomId: integer("room_id").notNull(),
	userId: integer("user_id").notNull(),
	username: varchar({ length: 100 }).default(''),
	color: varchar({ length: 10 }).default(''),
	lastSeen: timestamp("last_seen", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	joinedAt: timestamp("joined_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_game_room_players_room").using("btree", table.roomId.asc().nullsLast().op("int4_ops")),
	index("idx_game_room_players_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("game_room_players_room_id_user_id_key").on(table.roomId, table.userId),
]);

export const gameEvents = pgTable("game_events", {
	id: serial().primaryKey().notNull(),
	roomId: integer("room_id").notNull(),
	seq: integer().notNull(),
	type: varchar({ length: 30 }).notNull(),
	actorId: integer("actor_id"),
	payload: jsonb().default({}).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_game_events_room").using("btree", table.roomId.asc().nullsLast().op("int4_ops")),
	unique("game_events_room_id_seq_key").on(table.roomId, table.seq),
]);

export const gameRiskExempt = pgTable("game_risk_exempt", {
	userId: integer("user_id").primaryKey().notNull(),
	email: varchar({ length: 160 }).default('').notNull(),
	reason: varchar({ length: 200 }).default('').notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
});

export const gameSessions = pgTable("game_sessions", {
	id: serial().primaryKey().notNull(),
	sessionToken: varchar("session_token", { length: 64 }).notNull(),
	gameId: integer("game_id").notNull(),
	userId: integer("user_id").notNull(),
	seed: varchar({ length: 32 }).notNull(),
	config: jsonb(),
	isDebug: boolean("is_debug").default(false),
	status: varchar({ length: 12 }).default('open'),
	reportCount: integer("report_count").default(0),
	lastReportScore: integer("last_report_score").default(0),
	startedAt: timestamp("started_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	expiresAt: timestamp("expires_at", { mode: 'string' }).notNull(),
	consumedAt: timestamp("consumed_at", { mode: 'string' }),
}, (table) => [
	index("idx_game_sessions_game").using("btree", table.gameId.asc().nullsLast().op("int4_ops")),
	index("idx_game_sessions_status").using("btree", table.status.asc().nullsLast().op("text_ops"), table.expiresAt.asc().nullsLast().op("timestamp_ops")),
	index("idx_game_sessions_user").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	unique("game_sessions_session_token_key").on(table.sessionToken),
]);

export const gameAnticheatFlags = pgTable("game_anticheat_flags", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	gameId: integer("game_id").notNull(),
	sessionId: integer("session_id"),
	ruleCode: varchar("rule_code", { length: 40 }).notNull(),
	severity: varchar({ length: 10 }).default('medium').notNull(),
	action: varchar({ length: 12 }).default('mark').notNull(),
	detail: jsonb(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_ac_flags_game").using("btree", table.gameId.asc().nullsLast().op("int4_ops")),
	index("idx_ac_flags_user").using("btree", table.userId.asc().nullsLast().op("int4_ops"), table.ruleCode.asc().nullsLast().op("int4_ops")),
]);

export const postLikes = pgTable("post_likes", {
	postId: integer("post_id").notNull(),
	userId: integer("user_id").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	foreignKey({
			columns: [table.postId],
			foreignColumns: [posts.id],
			name: "post_likes_post_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "post_likes_user_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.postId, table.userId], name: "post_likes_pkey"}),
]);
