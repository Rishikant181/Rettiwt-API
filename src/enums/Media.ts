/**
 * The different types of media items.
 *
 * @public
 */
export enum MediaType {
	PHOTO = 'PHOTO',
	VIDEO = 'VIDEO',
	GIF = 'GIF',
}

/**
 * The category of an uploaded media item, sent to X as `media_category`.
 *
 * @remarks
 * - `tweet_image`, `tweet_gif`, `tweet_video`: media to be attached to a tweet.
 * - `dm_image`, `dm_gif`, `dm_video`: media to be sent in a direct message.
 *
 * @public
 */
export enum MediaCategory {
	TWEET_IMAGE = 'tweet_image',
	TWEET_GIF = 'tweet_gif',
	TWEET_VIDEO = 'tweet_video',
	DM_IMAGE = 'dm_image',
	DM_GIF = 'dm_gif',
	DM_VIDEO = 'dm_video',
}
