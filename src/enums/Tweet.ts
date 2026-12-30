/**
 * The different types of sorting options when fetching replies to tweets.
 */
export enum TweetRepliesSortType {
	LIKES = 'LIKES',
	LATEST = 'LATEST',
	RELEVANCE = 'RELEVANCE',
}

/**
 * Who is allowed to reply to a posted tweet.
 *
 * @public
 */
export enum TweetReplySettings {
	EVERYONE = 'everyone',
	FOLLOWING = 'following',
	MENTIONED_USERS = 'mentionedUsers',
}
