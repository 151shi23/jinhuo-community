import { relations } from "drizzle-orm/relations";
import { posts, postComments, users, postImages, postTips, userPostSkins, userEquippedPostSkin, userSignIns, channels, channelAdmins, userFollows, privateMessages, privateMessageAttachments, ads, adClicks, adImpressions, videoAds, videoAdViews, skyeyeRiskProfiles, skyeyeBehaviorLogs, skyeyeRiskEvents, skyeyeAppeals, aegisRiskProfiles, aegisBehaviorLogs, aegisRiskEvents, aegisAppeals, adSlots, chatMessages, chatReads, postVideos, postMentions, topics, postTopics, polls, pollOptions, pollVotes, oauthBindings, oauthBindingDisplay, channelPro, channelProCertifications, openDevelopers, openApps, docCategories, docSections, announcements, announcementReads, docs, channelGroups, channelInvites, subChannels, channelMembers, channelSettings, channelProSubscriptions, channelProArrears, channelProBans, channelPosts, channelPostComments, channelProducts, channelProductOrders, channelProductReviews, coinTransactions, novels, novelChapters, novelBookshelf, novelChapterPurchases, novelRewards, novelComments, novelAuditRecords, novelCategories, redeemCodes, redeemRecords, postLikes } from "./schema";

export const postCommentsRelations = relations(postComments, ({one}) => ({
	post: one(posts, {
		fields: [postComments.postId],
		references: [posts.id]
	}),
	user: one(users, {
		fields: [postComments.userId],
		references: [users.id]
	}),
}));

export const postsRelations = relations(posts, ({many}) => ({
	postComments: many(postComments),
	postImages: many(postImages),
	postTips: many(postTips),
	postVideos: many(postVideos),
	postMentions: many(postMentions),
	postTopics: many(postTopics),
	polls: many(polls),
	postLikes: many(postLikes),
}));

export const usersRelations = relations(users, ({many}) => ({
	postComments: many(postComments),
	postTips_authorId: many(postTips, {
		relationName: "postTips_authorId_users_id"
	}),
	postTips_tipperId: many(postTips, {
		relationName: "postTips_tipperId_users_id"
	}),
	userPostSkins: many(userPostSkins),
	userEquippedPostSkins: many(userEquippedPostSkin),
	userSignIns: many(userSignIns),
	userFollows_followerId: many(userFollows, {
		relationName: "userFollows_followerId_users_id"
	}),
	userFollows_followingId: many(userFollows, {
		relationName: "userFollows_followingId_users_id"
	}),
	privateMessages_receiverId: many(privateMessages, {
		relationName: "privateMessages_receiverId_users_id"
	}),
	privateMessages_senderId: many(privateMessages, {
		relationName: "privateMessages_senderId_users_id"
	}),
	skyeyeRiskProfiles: many(skyeyeRiskProfiles),
	skyeyeBehaviorLogs: many(skyeyeBehaviorLogs),
	skyeyeRiskEvents: many(skyeyeRiskEvents),
	skyeyeAppeals: many(skyeyeAppeals),
	aegisRiskProfiles: many(aegisRiskProfiles),
	aegisBehaviorLogs: many(aegisBehaviorLogs),
	aegisRiskEvents: many(aegisRiskEvents),
	aegisAppeals: many(aegisAppeals),
	chatMessages: many(chatMessages),
	chatReads: many(chatReads),
	postMentions_mentionedBy: many(postMentions, {
		relationName: "postMentions_mentionedBy_users_id"
	}),
	postMentions_userId: many(postMentions, {
		relationName: "postMentions_userId_users_id"
	}),
	topics: many(topics),
	pollOptions: many(pollOptions),
	pollVotes: many(pollVotes),
	channelInvites: many(channelInvites),
	channelMembers: many(channelMembers),
	channelProBans: many(channelProBans),
	channelPosts: many(channelPosts),
	channelPostComments: many(channelPostComments),
	channelProductOrders_buyerId: many(channelProductOrders, {
		relationName: "channelProductOrders_buyerId_users_id"
	}),
	channelProductOrders_channelOwnerId: many(channelProductOrders, {
		relationName: "channelProductOrders_channelOwnerId_users_id"
	}),
	channelProductReviews: many(channelProductReviews),
	coinTransactions: many(coinTransactions),
	novelBookshelves: many(novelBookshelf),
	novelChapterPurchases: many(novelChapterPurchases),
	novelRewards_authorId: many(novelRewards, {
		relationName: "novelRewards_authorId_users_id"
	}),
	novelRewards_userId: many(novelRewards, {
		relationName: "novelRewards_userId_users_id"
	}),
	novelComments: many(novelComments),
	novelAuditRecords: many(novelAuditRecords),
	novels: many(novels),
	postLikes: many(postLikes),
}));

export const postImagesRelations = relations(postImages, ({one}) => ({
	post: one(posts, {
		fields: [postImages.postId],
		references: [posts.id]
	}),
}));

export const postTipsRelations = relations(postTips, ({one}) => ({
	user_authorId: one(users, {
		fields: [postTips.authorId],
		references: [users.id],
		relationName: "postTips_authorId_users_id"
	}),
	post: one(posts, {
		fields: [postTips.postId],
		references: [posts.id]
	}),
	user_tipperId: one(users, {
		fields: [postTips.tipperId],
		references: [users.id],
		relationName: "postTips_tipperId_users_id"
	}),
}));

export const userPostSkinsRelations = relations(userPostSkins, ({one}) => ({
	user: one(users, {
		fields: [userPostSkins.userId],
		references: [users.id]
	}),
}));

export const userEquippedPostSkinRelations = relations(userEquippedPostSkin, ({one}) => ({
	user: one(users, {
		fields: [userEquippedPostSkin.userId],
		references: [users.id]
	}),
}));

export const userSignInsRelations = relations(userSignIns, ({one}) => ({
	user: one(users, {
		fields: [userSignIns.userId],
		references: [users.id]
	}),
}));

export const channelAdminsRelations = relations(channelAdmins, ({one}) => ({
	channel: one(channels, {
		fields: [channelAdmins.channelId],
		references: [channels.id]
	}),
}));

export const channelsRelations = relations(channels, ({many}) => ({
	channelAdmins: many(channelAdmins),
	channelGroups: many(channelGroups),
	channelInvites: many(channelInvites),
	subChannels: many(subChannels),
	channelMembers: many(channelMembers),
	channelSettings: many(channelSettings),
	channelProSubscriptions: many(channelProSubscriptions),
	channelProArrears: many(channelProArrears),
	channelPosts: many(channelPosts),
	channelProducts: many(channelProducts),
	channelProductOrders: many(channelProductOrders),
}));

export const userFollowsRelations = relations(userFollows, ({one}) => ({
	user_followerId: one(users, {
		fields: [userFollows.followerId],
		references: [users.id],
		relationName: "userFollows_followerId_users_id"
	}),
	user_followingId: one(users, {
		fields: [userFollows.followingId],
		references: [users.id],
		relationName: "userFollows_followingId_users_id"
	}),
}));

export const privateMessagesRelations = relations(privateMessages, ({one, many}) => ({
	user_receiverId: one(users, {
		fields: [privateMessages.receiverId],
		references: [users.id],
		relationName: "privateMessages_receiverId_users_id"
	}),
	user_senderId: one(users, {
		fields: [privateMessages.senderId],
		references: [users.id],
		relationName: "privateMessages_senderId_users_id"
	}),
	privateMessageAttachments: many(privateMessageAttachments),
}));

export const privateMessageAttachmentsRelations = relations(privateMessageAttachments, ({one}) => ({
	privateMessage: one(privateMessages, {
		fields: [privateMessageAttachments.messageId],
		references: [privateMessages.id]
	}),
}));

export const adClicksRelations = relations(adClicks, ({one}) => ({
	ad: one(ads, {
		fields: [adClicks.adId],
		references: [ads.id]
	}),
}));

export const adsRelations = relations(ads, ({one, many}) => ({
	adClicks: many(adClicks),
	adImpressions: many(adImpressions),
	adSlot: one(adSlots, {
		fields: [ads.slotId],
		references: [adSlots.id]
	}),
}));

export const adImpressionsRelations = relations(adImpressions, ({one}) => ({
	ad: one(ads, {
		fields: [adImpressions.adId],
		references: [ads.id]
	}),
}));

export const videoAdViewsRelations = relations(videoAdViews, ({one}) => ({
	videoAd: one(videoAds, {
		fields: [videoAdViews.videoAdId],
		references: [videoAds.id]
	}),
}));

export const videoAdsRelations = relations(videoAds, ({many}) => ({
	videoAdViews: many(videoAdViews),
}));

export const skyeyeRiskProfilesRelations = relations(skyeyeRiskProfiles, ({one}) => ({
	user: one(users, {
		fields: [skyeyeRiskProfiles.userId],
		references: [users.id]
	}),
}));

export const skyeyeBehaviorLogsRelations = relations(skyeyeBehaviorLogs, ({one}) => ({
	user: one(users, {
		fields: [skyeyeBehaviorLogs.userId],
		references: [users.id]
	}),
}));

export const skyeyeRiskEventsRelations = relations(skyeyeRiskEvents, ({one, many}) => ({
	user: one(users, {
		fields: [skyeyeRiskEvents.userId],
		references: [users.id]
	}),
	skyeyeAppeals: many(skyeyeAppeals),
}));

export const skyeyeAppealsRelations = relations(skyeyeAppeals, ({one}) => ({
	skyeyeRiskEvent: one(skyeyeRiskEvents, {
		fields: [skyeyeAppeals.riskEventId],
		references: [skyeyeRiskEvents.id]
	}),
	user: one(users, {
		fields: [skyeyeAppeals.userId],
		references: [users.id]
	}),
}));

export const aegisRiskProfilesRelations = relations(aegisRiskProfiles, ({one}) => ({
	user: one(users, {
		fields: [aegisRiskProfiles.userId],
		references: [users.id]
	}),
}));

export const aegisBehaviorLogsRelations = relations(aegisBehaviorLogs, ({one}) => ({
	user: one(users, {
		fields: [aegisBehaviorLogs.userId],
		references: [users.id]
	}),
}));

export const aegisRiskEventsRelations = relations(aegisRiskEvents, ({one, many}) => ({
	user: one(users, {
		fields: [aegisRiskEvents.userId],
		references: [users.id]
	}),
	aegisAppeals: many(aegisAppeals),
}));

export const aegisAppealsRelations = relations(aegisAppeals, ({one}) => ({
	aegisRiskEvent: one(aegisRiskEvents, {
		fields: [aegisAppeals.riskEventId],
		references: [aegisRiskEvents.id]
	}),
	user: one(users, {
		fields: [aegisAppeals.userId],
		references: [users.id]
	}),
}));

export const adSlotsRelations = relations(adSlots, ({many}) => ({
	ads: many(ads),
}));

export const chatMessagesRelations = relations(chatMessages, ({one, many}) => ({
	user: one(users, {
		fields: [chatMessages.userId],
		references: [users.id]
	}),
	chatReads: many(chatReads),
}));

export const chatReadsRelations = relations(chatReads, ({one}) => ({
	chatMessage: one(chatMessages, {
		fields: [chatReads.messageId],
		references: [chatMessages.id]
	}),
	user: one(users, {
		fields: [chatReads.userId],
		references: [users.id]
	}),
}));

export const postVideosRelations = relations(postVideos, ({one}) => ({
	post: one(posts, {
		fields: [postVideos.postId],
		references: [posts.id]
	}),
}));

export const postMentionsRelations = relations(postMentions, ({one}) => ({
	user_mentionedBy: one(users, {
		fields: [postMentions.mentionedBy],
		references: [users.id],
		relationName: "postMentions_mentionedBy_users_id"
	}),
	post: one(posts, {
		fields: [postMentions.postId],
		references: [posts.id]
	}),
	user_userId: one(users, {
		fields: [postMentions.userId],
		references: [users.id],
		relationName: "postMentions_userId_users_id"
	}),
}));

export const topicsRelations = relations(topics, ({one, many}) => ({
	user: one(users, {
		fields: [topics.creatorId],
		references: [users.id]
	}),
	postTopics: many(postTopics),
}));

export const postTopicsRelations = relations(postTopics, ({one}) => ({
	post: one(posts, {
		fields: [postTopics.postId],
		references: [posts.id]
	}),
	topic: one(topics, {
		fields: [postTopics.topicId],
		references: [topics.id]
	}),
}));

export const pollsRelations = relations(polls, ({one, many}) => ({
	post: one(posts, {
		fields: [polls.postId],
		references: [posts.id]
	}),
	pollOptions: many(pollOptions),
	pollVotes: many(pollVotes),
}));

export const pollOptionsRelations = relations(pollOptions, ({one, many}) => ({
	user: one(users, {
		fields: [pollOptions.createdBy],
		references: [users.id]
	}),
	poll: one(polls, {
		fields: [pollOptions.pollId],
		references: [polls.id]
	}),
	pollVotes: many(pollVotes),
}));

export const pollVotesRelations = relations(pollVotes, ({one}) => ({
	pollOption: one(pollOptions, {
		fields: [pollVotes.optionId],
		references: [pollOptions.id]
	}),
	poll: one(polls, {
		fields: [pollVotes.pollId],
		references: [polls.id]
	}),
	user: one(users, {
		fields: [pollVotes.userId],
		references: [users.id]
	}),
}));

export const oauthBindingDisplayRelations = relations(oauthBindingDisplay, ({one}) => ({
	oauthBinding: one(oauthBindings, {
		fields: [oauthBindingDisplay.bindingId],
		references: [oauthBindings.id]
	}),
}));

export const oauthBindingsRelations = relations(oauthBindings, ({many}) => ({
	oauthBindingDisplays: many(oauthBindingDisplay),
}));

export const channelProCertificationsRelations = relations(channelProCertifications, ({one}) => ({
	channelPro: one(channelPro, {
		fields: [channelProCertifications.channelId],
		references: [channelPro.id]
	}),
}));

export const channelProRelations = relations(channelPro, ({many}) => ({
	channelProCertifications: many(channelProCertifications),
	channelProBans: many(channelProBans),
}));

export const openAppsRelations = relations(openApps, ({one}) => ({
	openDeveloper: one(openDevelopers, {
		fields: [openApps.developerId],
		references: [openDevelopers.id]
	}),
}));

export const openDevelopersRelations = relations(openDevelopers, ({many}) => ({
	openApps: many(openApps),
}));

export const docSectionsRelations = relations(docSections, ({one, many}) => ({
	docCategory: one(docCategories, {
		fields: [docSections.categoryId],
		references: [docCategories.id]
	}),
	docSection: one(docSections, {
		fields: [docSections.parentId],
		references: [docSections.id],
		relationName: "docSections_parentId_docSections_id"
	}),
	docSections: many(docSections, {
		relationName: "docSections_parentId_docSections_id"
	}),
	docs: many(docs),
}));

export const docCategoriesRelations = relations(docCategories, ({one, many}) => ({
	docSections: many(docSections),
	docs: many(docs),
	docCategory: one(docCategories, {
		fields: [docCategories.parentId],
		references: [docCategories.id],
		relationName: "docCategories_parentId_docCategories_id"
	}),
	docCategories: many(docCategories, {
		relationName: "docCategories_parentId_docCategories_id"
	}),
}));

export const announcementReadsRelations = relations(announcementReads, ({one}) => ({
	announcement: one(announcements, {
		fields: [announcementReads.announcementId],
		references: [announcements.id]
	}),
}));

export const announcementsRelations = relations(announcements, ({many}) => ({
	announcementReads: many(announcementReads),
}));

export const docsRelations = relations(docs, ({one}) => ({
	docCategory: one(docCategories, {
		fields: [docs.categoryId],
		references: [docCategories.id]
	}),
	docSection: one(docSections, {
		fields: [docs.sectionId],
		references: [docSections.id]
	}),
}));

export const channelGroupsRelations = relations(channelGroups, ({one, many}) => ({
	channel: one(channels, {
		fields: [channelGroups.channelId],
		references: [channels.id]
	}),
	subChannels: many(subChannels),
}));

export const channelInvitesRelations = relations(channelInvites, ({one}) => ({
	channel: one(channels, {
		fields: [channelInvites.channelId],
		references: [channels.id]
	}),
	user: one(users, {
		fields: [channelInvites.createdBy],
		references: [users.id]
	}),
}));

export const subChannelsRelations = relations(subChannels, ({one, many}) => ({
	channel: one(channels, {
		fields: [subChannels.channelId],
		references: [channels.id]
	}),
	channelGroup: one(channelGroups, {
		fields: [subChannels.groupId],
		references: [channelGroups.id]
	}),
	channelPosts: many(channelPosts),
}));

export const channelMembersRelations = relations(channelMembers, ({one}) => ({
	channel: one(channels, {
		fields: [channelMembers.channelId],
		references: [channels.id]
	}),
	user: one(users, {
		fields: [channelMembers.userId],
		references: [users.id]
	}),
}));

export const channelSettingsRelations = relations(channelSettings, ({one}) => ({
	channel: one(channels, {
		fields: [channelSettings.channelId],
		references: [channels.id]
	}),
}));

export const channelProSubscriptionsRelations = relations(channelProSubscriptions, ({one}) => ({
	channel: one(channels, {
		fields: [channelProSubscriptions.channelId],
		references: [channels.id]
	}),
}));

export const channelProArrearsRelations = relations(channelProArrears, ({one}) => ({
	channel: one(channels, {
		fields: [channelProArrears.channelId],
		references: [channels.id]
	}),
}));

export const channelProBansRelations = relations(channelProBans, ({one}) => ({
	user: one(users, {
		fields: [channelProBans.bannedBy],
		references: [users.id]
	}),
	channelPro: one(channelPro, {
		fields: [channelProBans.channelId],
		references: [channelPro.id]
	}),
}));

export const channelPostsRelations = relations(channelPosts, ({one, many}) => ({
	channel: one(channels, {
		fields: [channelPosts.channelId],
		references: [channels.id]
	}),
	subChannel: one(subChannels, {
		fields: [channelPosts.subChannelId],
		references: [subChannels.id]
	}),
	user: one(users, {
		fields: [channelPosts.userId],
		references: [users.id]
	}),
	channelPostComments: many(channelPostComments),
}));

export const channelPostCommentsRelations = relations(channelPostComments, ({one, many}) => ({
	channelPostComment: one(channelPostComments, {
		fields: [channelPostComments.parentId],
		references: [channelPostComments.id],
		relationName: "channelPostComments_parentId_channelPostComments_id"
	}),
	channelPostComments: many(channelPostComments, {
		relationName: "channelPostComments_parentId_channelPostComments_id"
	}),
	channelPost: one(channelPosts, {
		fields: [channelPostComments.postId],
		references: [channelPosts.id]
	}),
	user: one(users, {
		fields: [channelPostComments.userId],
		references: [users.id]
	}),
}));

export const channelProductsRelations = relations(channelProducts, ({one, many}) => ({
	channel: one(channels, {
		fields: [channelProducts.channelId],
		references: [channels.id]
	}),
	channelProductOrders: many(channelProductOrders),
	channelProductReviews: many(channelProductReviews),
}));

export const channelProductOrdersRelations = relations(channelProductOrders, ({one, many}) => ({
	user_buyerId: one(users, {
		fields: [channelProductOrders.buyerId],
		references: [users.id],
		relationName: "channelProductOrders_buyerId_users_id"
	}),
	channel: one(channels, {
		fields: [channelProductOrders.channelId],
		references: [channels.id]
	}),
	user_channelOwnerId: one(users, {
		fields: [channelProductOrders.channelOwnerId],
		references: [users.id],
		relationName: "channelProductOrders_channelOwnerId_users_id"
	}),
	channelProduct: one(channelProducts, {
		fields: [channelProductOrders.productId],
		references: [channelProducts.id]
	}),
	channelProductReviews: many(channelProductReviews),
}));

export const channelProductReviewsRelations = relations(channelProductReviews, ({one}) => ({
	channelProductOrder: one(channelProductOrders, {
		fields: [channelProductReviews.orderId],
		references: [channelProductOrders.id]
	}),
	channelProduct: one(channelProducts, {
		fields: [channelProductReviews.productId],
		references: [channelProducts.id]
	}),
	user: one(users, {
		fields: [channelProductReviews.userId],
		references: [users.id]
	}),
}));

export const coinTransactionsRelations = relations(coinTransactions, ({one}) => ({
	user: one(users, {
		fields: [coinTransactions.userId],
		references: [users.id]
	}),
}));

export const novelChaptersRelations = relations(novelChapters, ({one, many}) => ({
	novel: one(novels, {
		fields: [novelChapters.novelId],
		references: [novels.id]
	}),
	novelChapterPurchases: many(novelChapterPurchases),
	novelRewards: many(novelRewards),
	novelComments: many(novelComments),
}));

export const novelsRelations = relations(novels, ({one, many}) => ({
	novelChapters: many(novelChapters),
	novelBookshelves: many(novelBookshelf),
	novelChapterPurchases: many(novelChapterPurchases),
	novelRewards: many(novelRewards),
	novelComments: many(novelComments),
	novelAuditRecords: many(novelAuditRecords),
	user: one(users, {
		fields: [novels.authorId],
		references: [users.id]
	}),
	novelCategory: one(novelCategories, {
		fields: [novels.categoryId],
		references: [novelCategories.id]
	}),
}));

export const novelBookshelfRelations = relations(novelBookshelf, ({one}) => ({
	novel: one(novels, {
		fields: [novelBookshelf.novelId],
		references: [novels.id]
	}),
	user: one(users, {
		fields: [novelBookshelf.userId],
		references: [users.id]
	}),
}));

export const novelChapterPurchasesRelations = relations(novelChapterPurchases, ({one}) => ({
	novelChapter: one(novelChapters, {
		fields: [novelChapterPurchases.chapterId],
		references: [novelChapters.id]
	}),
	novel: one(novels, {
		fields: [novelChapterPurchases.novelId],
		references: [novels.id]
	}),
	user: one(users, {
		fields: [novelChapterPurchases.userId],
		references: [users.id]
	}),
}));

export const novelRewardsRelations = relations(novelRewards, ({one}) => ({
	user_authorId: one(users, {
		fields: [novelRewards.authorId],
		references: [users.id],
		relationName: "novelRewards_authorId_users_id"
	}),
	novelChapter: one(novelChapters, {
		fields: [novelRewards.chapterId],
		references: [novelChapters.id]
	}),
	novel: one(novels, {
		fields: [novelRewards.novelId],
		references: [novels.id]
	}),
	user_userId: one(users, {
		fields: [novelRewards.userId],
		references: [users.id],
		relationName: "novelRewards_userId_users_id"
	}),
}));

export const novelCommentsRelations = relations(novelComments, ({one, many}) => ({
	novelChapter: one(novelChapters, {
		fields: [novelComments.chapterId],
		references: [novelChapters.id]
	}),
	novel: one(novels, {
		fields: [novelComments.novelId],
		references: [novels.id]
	}),
	novelComment: one(novelComments, {
		fields: [novelComments.parentId],
		references: [novelComments.id],
		relationName: "novelComments_parentId_novelComments_id"
	}),
	novelComments: many(novelComments, {
		relationName: "novelComments_parentId_novelComments_id"
	}),
	user: one(users, {
		fields: [novelComments.userId],
		references: [users.id]
	}),
}));

export const novelAuditRecordsRelations = relations(novelAuditRecords, ({one}) => ({
	user: one(users, {
		fields: [novelAuditRecords.adminId],
		references: [users.id]
	}),
	novel: one(novels, {
		fields: [novelAuditRecords.novelId],
		references: [novels.id]
	}),
}));

export const novelCategoriesRelations = relations(novelCategories, ({many}) => ({
	novels: many(novels),
}));

export const redeemRecordsRelations = relations(redeemRecords, ({one}) => ({
	redeemCode: one(redeemCodes, {
		fields: [redeemRecords.codeId],
		references: [redeemCodes.id]
	}),
}));

export const redeemCodesRelations = relations(redeemCodes, ({many}) => ({
	redeemRecords: many(redeemRecords),
}));

export const postLikesRelations = relations(postLikes, ({one}) => ({
	post: one(posts, {
		fields: [postLikes.postId],
		references: [posts.id]
	}),
	user: one(users, {
		fields: [postLikes.userId],
		references: [users.id]
	}),
}));