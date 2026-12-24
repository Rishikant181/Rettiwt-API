import { AxiosRequestConfig } from 'axios';

import { ResourceType } from '../enums/Resource';
import { CallRequests } from '../requests/Call';
import { DMRequests } from '../requests/DirectMessage';
import { JobRequests } from '../requests/Job';
import { ListRequests } from '../requests/List';
import { MediaRequests } from '../requests/Media';
import { SpaceRequests } from '../requests/Space';
import { TweetRequests } from '../requests/Tweet';
import { UserRequests } from '../requests/User';
import { IFetchArgs } from '../types/args/FetchArgs';
import { IPostArgs } from '../types/args/PostArgs';

import { TweetRepliesSortTypeMap } from './Tweet';

/**
 * Collection of requests to various resources.
 *
 * @internal
 */
export const Requests: { [key in keyof typeof ResourceType]: (args: IFetchArgs | IPostArgs) => AxiosRequestConfig } = {
	/* eslint-disable @typescript-eslint/naming-convention */

	CALL_CALENDAR_REFRESH: (args: IFetchArgs) => CallRequests.refreshCalendars(args.fromTime!, args.toTime!),
	CALL_CALENDAR_UNLINK: (args: IPostArgs) => CallRequests.unlinkCalendar(args.calendarProvider!),
	CALL_CALENDARS: () => CallRequests.linkedCalendars(),
	CALL_CANCEL: (args: IPostArgs) => CallRequests.cancel(args.id!, args.callOccurrence),
	CALL_CREATE: (args: IPostArgs) => CallRequests.create(args.audioOnly),
	CALL_CUSTOMIZE: (args: IPostArgs) => CallRequests.customize(args.id!, args.callCustomization!, args.callOccurrence),
	CALL_LIST: (args: IFetchArgs) => CallRequests.list(args.fromTime!, args.toTime!),
	CALL_REMINDER: (args: IPostArgs) => CallRequests.reminder(args.id!, args.reminder!, args.callOccurrence),
	CALL_RSVP: (args: IPostArgs) => CallRequests.rsvp(args.id!, args.rsvp!, args.callOccurrence),
	CALL_SCHEDULE: (args: IPostArgs) => CallRequests.schedule(args.call!),
	CALL_SEARCH_PEOPLE: (args: IFetchArgs) => CallRequests.searchPeople(args.id!, args.count),
	CALL_UPDATE: (args: IPostArgs) => CallRequests.update(args.id!, args.callUpdates!, args.callOccurrence),
	CALL_USER_AVAILABILITY: (args: IFetchArgs) => CallRequests.userAvailability(args.id!, args.fromTime!, args.toTime!),

	JOB_DETAILS: (args: IFetchArgs) => JobRequests.details(args.id!),
	JOB_LOCATIONS: (args: IFetchArgs) => JobRequests.locations(args.id!),
	JOB_SEARCH: (args: IFetchArgs) => JobRequests.search(args.jobFilter!, args.count, args.cursor),

	LIST_CREATE: (args: IPostArgs) => ListRequests.create(args.list!),
	LIST_DELETE: (args: IPostArgs) => ListRequests.delete(args.id!),
	LIST_DETAILS: (args: IFetchArgs) => ListRequests.details(args.id!),
	LIST_MEMBERS: (args: IFetchArgs) => ListRequests.members(args.id!, args.count, args.cursor),
	LIST_MEMBER_ADD: (args: IPostArgs) => ListRequests.addMember(args.id!, args.userId!),
	LIST_MEMBER_REMOVE: (args: IPostArgs) => ListRequests.removeMember(args.id!, args.userId!),
	LIST_MUTE: (args: IPostArgs) => ListRequests.mute(args.id!),
	LIST_TWEETS: (args: IFetchArgs) => ListRequests.tweets(args.id!, args.count, args.cursor),
	LIST_UNMUTE: (args: IPostArgs) => ListRequests.unmute(args.id!),
	LIST_UPDATE: (args: IPostArgs) => ListRequests.update(args.id!, args.listUpdates!),

	MEDIA_UPLOAD_APPEND: (args: IPostArgs) => MediaRequests.appendUpload(args.upload!.id!, args.upload!.media!),
	MEDIA_UPLOAD_FINALIZE: (args: IPostArgs) => MediaRequests.finalizeUpload(args.upload!.id!),
	MEDIA_UPLOAD_INITIALIZE: (args: IPostArgs) =>
		MediaRequests.initializeUpload(args.upload!.size!, args.upload!.mediaCategory),
	MEDIA_METADATA_CREATE: (args: IPostArgs) => MediaRequests.createMetadata(args.mediaMetadata!),

	DM_CONVERSATION: (args: IFetchArgs) => DMRequests.conversation(args.conversationId!, args.maxId),
	DM_XCHAT_INITIAL_PAGE: () => DMRequests.xChatInitialPage(),
	DM_XCHAT_PUBLIC_KEYS: (args: IFetchArgs) => DMRequests.xChatPublicKeys(args.ids!, args.includeJuiceboxTokens),
	DM_INBOX_INITIAL_STATE: () => DMRequests.inboxInitial(),
	DM_INBOX_TIMELINE: (args: IFetchArgs) => DMRequests.inboxTimeline(args.maxId),
	DM_DELETE_CONVERSATION: (args: IPostArgs) => DMRequests.deleteConversation(args.conversationId!),

	SPACE_DETAILS: (args: IFetchArgs) =>
		SpaceRequests.details(args.id!, args.withReplays, args.withListeners, args.isMetatagsQuery),

	TWEET_BOOKMARK: (args: IPostArgs) => TweetRequests.bookmark(args.id!),
	TWEET_DETAILS: (args: IFetchArgs) => TweetRequests.details(args.id!),
	TWEET_DETAILS_ALT: (args: IFetchArgs) => TweetRequests.replies(args.id!),
	TWEET_DETAILS_BULK: (args: IFetchArgs) => TweetRequests.bulkDetails(args.ids!),
	TWEET_HISTORY: (args: IFetchArgs) => TweetRequests.history(args.id!),
	TWEET_LIKE: (args: IPostArgs) => TweetRequests.like(args.id!),
	TWEET_LIKERS: (args: IFetchArgs) => TweetRequests.likers(args.id!, args.count, args.cursor),
	TWEET_POST: (args: IPostArgs) => TweetRequests.post(args.tweet!),
	TWEET_POST_NOTE: (args: IPostArgs) => TweetRequests.postNote(args.tweet!),
	TWEET_REPLIES: (args: IFetchArgs) =>
		TweetRequests.replies(args.id!, args.cursor, args.sortBy ? TweetRepliesSortTypeMap[args.sortBy] : undefined),
	TWEET_RETWEET: (args: IPostArgs) => TweetRequests.retweet(args.id!),
	TWEET_RETWEETERS: (args: IFetchArgs) => TweetRequests.retweeters(args.id!, args.count, args.cursor),
	TWEET_SCHEDULE: (args: IPostArgs) => TweetRequests.schedule(args.tweet!),
	TWEET_SEARCH: (args: IFetchArgs) => TweetRequests.search(args.filter!, args.count, args.cursor),
	TWEET_UNBOOKMARK: (args: IPostArgs) => TweetRequests.unbookmark(args.id!),
	TWEET_UNLIKE: (args: IPostArgs) => TweetRequests.unlike(args.id!),
	TWEET_UNPOST: (args: IPostArgs) => TweetRequests.unpost(args.id!),
	TWEET_UNRETWEET: (args: IPostArgs) => TweetRequests.unretweet(args.id!),
	TWEET_UNSCHEDULE: (args: IPostArgs) => TweetRequests.unschedule(args.id!),

	USER_AFFILIATES: (args: IFetchArgs) => UserRequests.affiliates(args.id!, args.count, args.cursor),
	USER_ANALYTICS: (args: IFetchArgs) =>
		UserRequests.analytics(
			args.fromTime!,
			args.toTime!,
			args.granularity!,
			args.metrics!,
			args.showVerifiedFollowers!,
		),
	USER_BOOKMARKS: (args: IFetchArgs) => UserRequests.bookmarks(args.count, args.cursor),
	USER_BOOKMARK_FOLDERS: (args: IFetchArgs) => UserRequests.bookmarkFolders(args.cursor),
	USER_BOOKMARK_FOLDER_TWEETS: (args: IFetchArgs) =>
		UserRequests.bookmarkFolderTweets(args.id!, args.count, args.cursor),
	USER_ABOUT_BY_USERNAME: (args: IFetchArgs) => UserRequests.aboutByUsername(args.id!),
	USER_DETAILS_BY_USERNAME: (args: IFetchArgs) => UserRequests.detailsByUsername(args.id!),
	USER_DETAILS_BY_ID: (args: IFetchArgs) => UserRequests.detailsById(args.id!),
	USER_DETAILS_BY_IDS_BULK: (args: IFetchArgs) => UserRequests.bulkDetailsByIds(args.ids!),
	USER_FEED_FOLLOWED: (args: IFetchArgs) => UserRequests.followed(args.count, args.cursor),
	USER_FEED_RECOMMENDED: (args: IFetchArgs) => UserRequests.recommended(args.count, args.cursor),
	USER_FOLLOW: (args: IPostArgs) => UserRequests.follow(args.id!),
	USER_FOLLOWING: (args: IFetchArgs) => UserRequests.following(args.id!, args.count, args.cursor),
	USER_FOLLOWERS: (args: IFetchArgs) => UserRequests.followers(args.id!, args.count, args.cursor),
	USER_HIGHLIGHTS: (args: IFetchArgs) => UserRequests.highlights(args.id!, args.count, args.cursor),
	USER_LIKES: (args: IFetchArgs) => UserRequests.likes(args.id!, args.count, args.cursor),
	USER_LISTS: (args: IFetchArgs) => UserRequests.lists(args.id!, args.count, args.cursor),
	USER_MEDIA: (args: IFetchArgs) => UserRequests.media(args.id!, args.count, args.cursor),
	USER_NOTIFICATIONS: (args: IFetchArgs) => UserRequests.notifications(args.count, args.cursor),
	USER_REMOVE_FOLLOWER: (args: IPostArgs) => UserRequests.removeFollower(args.id!),
	USER_SEARCH: (args: IFetchArgs) => UserRequests.search(args.id!, args.count, args.cursor),
	USER_SUGGESTIONS: (args: IFetchArgs) => UserRequests.suggestions(args.creatorOnly),
	USER_SUBSCRIPTIONS: (args: IFetchArgs) => UserRequests.subscriptions(args.id!, args.count, args.cursor),
	USER_TIMELINE: (args: IFetchArgs) => UserRequests.tweets(args.id!, args.count, args.cursor),
	USER_TIMELINE_AND_REPLIES: (args: IFetchArgs) => UserRequests.tweetsAndReplies(args.id!, args.count, args.cursor),
	USER_UNFOLLOW: (args: IPostArgs) => UserRequests.unfollow(args.id!),
	USER_PROFILE_UPDATE: (args: IPostArgs) => UserRequests.updateProfile(args.profileOptions!),
	USER_PROFILE_IMAGE_UPDATE: (args: IPostArgs) => UserRequests.updateProfileImage(args.profileImage!),
	USER_PROFILE_BANNER_UPDATE: (args: IPostArgs) => UserRequests.updateProfileBanner(args.profileBanner!),
	USER_USERNAME_CHANGE: (args: IPostArgs) => UserRequests.changeUsername(args.username!),
	USER_PASSWORD_CHANGE: (args: IPostArgs) =>
		UserRequests.changePassword(args.changePassword!.currentPassword, args.changePassword!.newPassword),

	/* eslint-enable @typescript-eslint/naming-convention */
};
