import { statSync } from 'fs';

import { Extractors } from '../../collections/Extractors';
import { BaseType } from '../../enums/Data';
import { ResourceType } from '../../enums/Resource';
import { TweetRepliesSortType } from '../../enums/Tweet';
import { CursoredData } from '../../models/data/CursoredData';
import { Tweet } from '../../models/data/Tweet';
import { User } from '../../models/data/User';

import { RettiwtConfig } from '../../models/RettiwtConfig';
import { IRetweetersOptions, ITweetFilter } from '../../types/args/FetchArgs';
import { IMediaMetadataArgs, INewTweet, IUploadArgs } from '../../types/args/PostArgs';
import { IMediaInitializeUploadResponse } from '../../types/raw/media/InitalizeUpload';

import { ITweetBookmarkResponse } from '../../types/raw/tweet/Bookmark';
import { ITweetDetailsResponse } from '../../types/raw/tweet/Details';
import { ITweetDetailsBulkResponse } from '../../types/raw/tweet/DetailsBulk';
import { ITweetHistoryResponse } from '../../types/raw/tweet/History';
import { ITweetLikeResponse } from '../../types/raw/tweet/Like';
import { ITweetLikersResponse } from '../../types/raw/tweet/Likers';
import { ITweetPostNoteResponse, ITweetPostResponse } from '../../types/raw/tweet/Post';
import { ITweetRepliesResponse } from '../../types/raw/tweet/Replies';
import { ITweetRetweetResponse } from '../../types/raw/tweet/Retweet';
import { ITweetRetweetersResponse } from '../../types/raw/tweet/Retweeters';
import { ITweetScheduleResponse } from '../../types/raw/tweet/Schedule';
import { ITweetSearchResponse } from '../../types/raw/tweet/Search';
import { ITweetUnbookmarkResponse } from '../../types/raw/tweet/Unbookmark';
import { ITweetUnlikeResponse } from '../../types/raw/tweet/Unlike';
import { ITweetUnpostResponse } from '../../types/raw/tweet/Unpost';
import { ITweetUnretweetResponse } from '../../types/raw/tweet/Unretweet';
import { ITweetUnscheduleResponse } from '../../types/raw/tweet/Unschedule';

import { FetcherService } from './FetcherService';

/**
 * Handles interacting with resources related to tweets.
 *
 * @public
 */
export class TweetService extends FetcherService {
	/**
	 * @param config - The config object for configuring the Rettiwt instance.
	 *
	 * @internal
	 */
	public constructor(config: RettiwtConfig) {
		super(config);
	}

	/**
	 * Decodes the combined pagination cursor used by `retweeters` with the `includeQuoters` option.
	 *
	 * A plain (legacy) retweeters cursor is passed through as the retweeters cursor, with the quoters cursor unset.
	 *
	 * @param cursor - The combined cursor returned by a previous call.
	 *
	 * @returns The decoded retweeters and quoters cursors.
	 */
	private _decodeCombinedCursor(cursor?: string): { quoters?: string; retweeters?: string } {
		const prefix = 'v1|r:';
		if (!cursor || !cursor.startsWith(prefix)) {
			return { retweeters: cursor };
		}

		const rest = cursor.slice(prefix.length);
		const separator = rest.indexOf('|q:');
		if (separator < 0) {
			return { retweeters: cursor };
		}

		try {
			return {
				retweeters: decodeURIComponent(rest.slice(0, separator)) || undefined,
				quoters: decodeURIComponent(rest.slice(separator + 3)) || undefined,
			};
		} catch {
			return { retweeters: cursor };
		}
	}

	/**
	 * Encodes the retweeters and quoters cursors into a single opaque cursor for `retweeters` with `includeQuoters`.
	 *
	 * @param retweeters - The bottom cursor of the retweeters batch (empty string if none).
	 * @param quoters - The bottom cursor of the quote-tweets search batch (empty string if none).
	 *
	 * @returns The combined cursor, or empty string if both cursors are empty.
	 */
	private _encodeCombinedCursor(retweeters: string, quoters: string): string {
		if (!retweeters && !quoters) {
			return '';
		}
		return `v1|r:${encodeURIComponent(retweeters)}|q:${encodeURIComponent(quoters)}`;
	}

	/**
	 * Bookmark a tweet.
	 *
	 * @param id - The ID of the tweet to be bookmarked.
	 *
	 * @returns Whether bookmarking was successful or not.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Bookmarking the Tweet with id '1234567890'
	 * rettiwt.tweet.bookmark('1234567890')
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 */
	public async bookmark(id: string): Promise<boolean> {
		const resource = ResourceType.TWEET_BOOKMARK;

		// Favoriting the tweet
		const response = await this.request<ITweetBookmarkResponse>(resource, {
			id: id,
		});

		// Deserializing response
		const data = Extractors[resource](response.data) ?? false;

		return data;
	}

	/**
	 * Get the details of one or more tweets.
	 *
	 * @param id - The ID/IDs of the target tweet/tweets.
	 *
	 * @returns
	 * The details of the tweet with the given ID.
	 *
	 * If more than one ID is provided, returns a list.
	 *
	 * If no tweet/tweets matches the given ID/IDs, returns `undefined`/`[]`.
	 *
	 * @example
	 *
	 * #### Fetching the details of a single tweet
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Fetching the details of the tweet with the id '1234567890'
	 * rettiwt.tweet.details('1234567890')
	 * .then(res => {
	 * 	console.log(res);	# 'res' is a single tweet
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 *
	 * @example
	 *
	 * #### Fetching the details of multiple tweets
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Fetching the details of the tweets with IDs '123', '456', '789'
	 * rettiwt.tweet.details(['123', '456', '789'])
	 * .then(res => {
	 * 	console.log(res);	# 'res' is an array of tweets
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 */
	public async details<T extends string | string[]>(id: T): Promise<T extends string ? Tweet | undefined : Tweet[]> {
		let resource: ResourceType;

		// If user is authenticated and details of single tweet required
		if (this.config.userId != undefined && typeof id == 'string') {
			resource = ResourceType.TWEET_DETAILS_ALT;

			// Fetching raw tweet details
			const response = await this.request<ITweetRepliesResponse>(resource, { id: id });

			// Deserializing response
			const data = Extractors[resource](response.data, id);

			return data as T extends string ? Tweet | undefined : Tweet[];
		}
		// If user is authenticated and details of multiple tweets required
		else if (this.config.userId != undefined && Array.isArray(id)) {
			resource = ResourceType.TWEET_DETAILS_BULK;

			// Fetching raw tweet details
			const response = await this.request<ITweetDetailsBulkResponse>(resource, { ids: id });

			// Deserializing response
			const data = Extractors[resource](response.data, id);

			return data as T extends string ? Tweet | undefined : Tweet[];
		}
		// If user is not authenticated
		else {
			resource = ResourceType.TWEET_DETAILS;

			// Fetching raw tweet details
			const response = await this.request<ITweetDetailsResponse>(resource, { id: String(id) });

			// Deserializing response
			const data = Extractors[resource](response.data, String(id));

			return data as T extends string ? Tweet | undefined : Tweet[];
		}
	}

	/**
	 * Get the edit history of a tweet.
	 *
	 * @param id - The ID of the target tweet.
	 *
	 * @returns The list of tweet versions, ordered by the returned timeline.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Fetching the edit history of the tweet with id '1234567890'
	 * rettiwt.tweet.history('1234567890')
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 */
	public async history(id: string): Promise<Tweet[]> {
		const resource = ResourceType.TWEET_HISTORY;

		// Fetching raw tweet history
		const response = await this.request<ITweetHistoryResponse>(resource, { id: id });

		// Deserializing response
		const data = Extractors[resource](response.data);

		return data;
	}

	/**
	 * Like a tweet.
	 *
	 * @param id - The ID of the tweet to be liked.
	 *
	 * @returns Whether liking was successful or not.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Liking the Tweet with id '1234567890'
	 * rettiwt.tweet.like('1234567890')
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 */
	public async like(id: string): Promise<boolean> {
		const resource = ResourceType.TWEET_LIKE;

		// Favoriting the tweet
		const response = await this.request<ITweetLikeResponse>(resource, {
			id: id,
		});

		// Deserializing response
		const data = Extractors[resource](response.data) ?? false;

		return data;
	}

	/**
	 * Get the list of users who liked a tweet. Only works for your own tweets.
	 *
	 * @param id - The ID of the target tweet.
	 * @param count - The number of likers to fetch, must be \<= 100.
	 * @param cursor - The cursor to the batch of likers to fetch.
	 *
	 * @returns The list of users who liked the given tweet.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Fetching the most recent 100 likers of the Tweet with id '1234567890'
	 * rettiwt.tweet.likers('1234567890')
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 */
	public async likers(id: string, count?: number, cursor?: string): Promise<CursoredData<User>> {
		const resource = ResourceType.TWEET_LIKERS;

		// Fetching raw likers
		const response = await this.request<ITweetLikersResponse>(resource, {
			id: id,
			count: count,
			cursor: cursor,
		});

		// Deserializing response
		const data = Extractors[resource](response.data);

		return data;
	}

	/**
	 * Post a tweet.
	 *
	 * @param options - The options describing the tweet to be posted. Check {@link TweetArgs} for available options.
	 *
	 * @returns The ID of the posted tweet.
	 *
	 * @example
	 *
	 * #### Posting a simple text
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Posting a tweet to twitter
	 * rettiwt.tweet.post({ text: 'Hello World!' })
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 *
	 * @example
	 *
	 * #### Posting a tweet with an image that has been already uploaded
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Posting a tweet, containing an image with ID '1234567890', to twitter
	 * rettiwt.tweet.post({ text: 'What a nice view!', media: [{ id: '1234567890' }] })
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 *
	 * @example
	 *
	 * #### Posting a reply to a tweet
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Posting a simple text reply, to a tweet with id "1234567890"
	 * rettiwt.tweet.post({ text: 'Hello!', replyTo: "1234567890" })
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 *
	 * @example
	 *
	 * #### Posting a tweet that quotes another tweet
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Posting a simple text tweet, quoting a tweet with id "1234567890"
	 * rettiwt.tweet.post({ text: 'Hello!', quote: "1234567890" })
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 */
	public async post(options: INewTweet): Promise<string | undefined> {
		// Use CreateNoteTweet endpoint for long-form tweets (X Premium, >280 chars)
		if ((options.text?.length ?? 0) > 280) {
			const response = await this.request<ITweetPostNoteResponse>(ResourceType.TWEET_POST_NOTE, {
				tweet: options,
			});

			return Extractors[ResourceType.TWEET_POST_NOTE](response.data);
		}

		const response = await this.request<ITweetPostResponse>(ResourceType.TWEET_POST, { tweet: options });

		return Extractors[ResourceType.TWEET_POST](response.data);
	}

	/**
	 * Get the list of users who quoted a tweet, i.e. posted a quote tweet of it.
	 *
	 * @param id - The ID of the target tweet.
	 * @param count - The number of quoters to fetch.
	 * @param cursor - The cursor to the batch of quoters to fetch.
	 *
	 * @returns The users who quoted the given tweet, de-duplicated and ordered by the search timeline.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Fetching users who quoted the Tweet with id '1234567890'
	 * rettiwt.tweet.quoters('1234567890')
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 *
	 * @remarks
	 * Quote tweets are found through the `quoted_tweet_id` search operator, so `next` is the search cursor and
	 * `count` is the number of quote tweets inspected per batch, not a hard upper bound on returned users.
	 */
	public async quoters(id: string, count?: number, cursor?: string): Promise<CursoredData<User>> {
		const quotes = await this.search({ quoted: id }, count, cursor);

		const list: User[] = [];
		const seen = new Set<string>();

		for (const tweet of quotes.list) {
			if (tweet.tweetBy && !seen.has(tweet.tweetBy.id)) {
				seen.add(tweet.tweetBy.id);
				list.push(tweet.tweetBy);
			}
		}

		const data = new CursoredData<User>({}, BaseType.USER);
		data.list = list;
		data.next = quotes.next;
		data.previous = quotes.previous;

		return data;
	}

	/**
	 * Get the list of replies to a tweet.
	 *
	 * If the target tweet is a thread,
	 * the first batch always contains all the tweets in the thread,
	 * if `sortBy` is set to {@link TweetRepliesSortType.RELEVANCE}.
	 *
	 * @param id - The ID of the target tweet.
	 * @param cursor - The cursor to the batch of replies to fetch.
	 * @param sortBy - The sorting order of the replies to fetch. Default is {@link TweetRepliesSortType.RECENT}.
	 *
	 * @returns The list of replies to the given tweet.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Fetching the first 100 replies to the Tweet with id '1234567890'
	 * rettiwt.tweet.replies('1234567890')
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 *
	 * @remarks
	 *
	 * If the given tweet is the start of/part of a thread, the first batch always contains all the tweets in the thread.
	 */
	public async replies(
		id: string,
		cursor?: string,
		sortBy: TweetRepliesSortType = TweetRepliesSortType.LATEST,
	): Promise<CursoredData<Tweet>> {
		const resource = ResourceType.TWEET_REPLIES;

		// Fetching raw list of replies
		const response = await this.request<ITweetDetailsResponse>(resource, {
			id: id,
			cursor: cursor,
			sortBy: sortBy,
		});

		// Deserializing response
		const data = Extractors[resource](response.data);

		return data;
	}

	/**
	 * Retweet a tweet.
	 *
	 * @param id - The ID of the target tweet.
	 *
	 * @returns Whether retweeting was successful or not.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Retweeting the Tweet with id '1234567890'
	 * rettiwt.tweet.retweet('1234567890')
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 */
	public async retweet(id: string): Promise<boolean> {
		const resource = ResourceType.TWEET_RETWEET;

		// Retweeting the tweet
		const response = await this.request<ITweetRetweetResponse>(resource, { id: id });

		// Deserializing response
		const data = Extractors[resource](response.data) ?? false;

		return data;
	}

	/**
	 * Get the list of users who retweeted a tweet.
	 *
	 * @param id - The ID of the target tweet.
	 * @param count - The number of retweeters to fetch, must be \<= 100.
	 * @param cursor - The cursor to the batch of retweeters to fetch.
	 * @param options - Options to fetch users who quoted the tweet instead of/alongside retweeters.
	 *
	 * @returns The list of users who retweeted (and, with `includeQuoters`, quoted) the given tweet.
	 *
	 * @remarks
	 * - `quotersOnly` and `includeQuoters` cannot be combined; an error is thrown if both are set.
	 * - `quotersOnly` is an alias for {@link quoters}: `count` is the number of quote tweets inspected per batch
	 * (at most 20, as with search) and `next`/`previous` are search cursors.
	 * - `includeQuoters` fetches one retweeters batch and one quote-tweets search batch in parallel, merges them without
	 * duplicates and returns a combined opaque cursor in `next` that advances both sources. The result may contain up to
	 * `count` retweeters plus the authors of up to 20 quote tweets (this can be more than `count` users in total).
	 * `previous` is the retweeters top cursor only, not a combined cursor.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Fetching the most recent 100 retweeters of the Tweet with id '1234567890'
	 * rettiwt.tweet.retweeters('1234567890')
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 */
	public async retweeters(
		id: string,
		count?: number,
		cursor?: string,
		options?: IRetweetersOptions,
	): Promise<CursoredData<User>> {
		const resource = ResourceType.TWEET_RETWEETERS;

		// Conflicting options
		if (options?.quotersOnly && options.includeQuoters) {
			throw new Error('The options quotersOnly and includeQuoters cannot be used together');
		}

		// Only the users who quoted the tweet were asked for
		if (options?.quotersOnly) {
			return this.quoters(id, count, cursor);
		}

		// Both retweeters and quote-tweet authors were asked for
		if (options?.includeQuoters) {
			const decodedCursor = this._decodeCombinedCursor(cursor);

			// Fetching both sources in parallel and merging them without duplicates
			const [retweetersResponse, quotes] = await Promise.all([
				this.request<ITweetRetweetersResponse>(resource, {
					id: id,
					count: count,
					cursor: decodedCursor.retweeters,
				}),
				this.search({ quoted: id }, count, decodedCursor.quoters),
			]);

			// Deserializing response
			const data: CursoredData<User> = Extractors[resource](retweetersResponse.data);

			const seen = new Set<string>(data.list.map((user) => user.id));
			for (const tweet of quotes.list) {
				if (tweet.tweetBy && !seen.has(tweet.tweetBy.id)) {
					seen.add(tweet.tweetBy.id);
					data.list.push(tweet.tweetBy);
				}
			}

			// Encoding both bottom cursors so the next call continues both sources
			data.next = this._encodeCombinedCursor(data.next, quotes.next);

			return data;
		}

		// Fetching raw list of retweeters
		const response = await this.request<ITweetRetweetersResponse>(resource, {
			id: id,
			count: count,
			cursor: cursor,
		});

		// Deserializing response
		const data: CursoredData<User> = Extractors[resource](response.data);

		return data;
	}

	/**
	 * Schedule a tweet.
	 *
	 * @param options - The options describing the tweet to be posted. Check {@link TweetArgs} for available options.
	 *
	 * @returns The ID of the schedule.
	 *
	 * @example
	 *
	 * #### Scheduling a simple text
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Scheduling a tweet to posted at 19th of August, 2024, at 11:59:00 AM, in local time
	 * rettiwt.tweet.schedule({ text: 'Hello World!', scheduleFor: new Date('2024-08-19 23:59:00') })
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 *
	 * @remarks
	 *
	 * Scheduling a tweet is similar to {@link post}ing, except that an extra parameter called `scheduleFor` is used.
	 */
	public async schedule(options: INewTweet): Promise<string | undefined> {
		const resource = ResourceType.TWEET_SCHEDULE;

		// Scheduling the tweet
		const response = await this.request<ITweetScheduleResponse>(resource, { tweet: options });

		// Deserializing response
		const data = Extractors[resource](response.data);

		return data;
	}

	/**
	 * Search for tweets using a filter.
	 *
	 * @param filter - The filter to be used for searching the tweets.
	 * @param count - The number of tweets to fetch, must be \<= 20.
	 * @param cursor - The cursor to the batch of tweets to fetch.
	 * @param results - The type of search results to fetch. Default is {@link ESearchResultType.LATEST}.
	 *
	 * @returns The list of tweets that match the given filter.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Fetching the most recent 5 tweets from user 'user1'
	 * rettiwt.tweet.search({ fromUsers: ['user1'] }, 5)
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 *
	 * @remarks
	 *
	 * For details about available filters, refer to {@link TweetFilter}
	 */
	public async search(filter: ITweetFilter, count?: number, cursor?: string): Promise<CursoredData<Tweet>> {
		const resource = ResourceType.TWEET_SEARCH;

		// Fetching raw list of filtered tweets
		const response = await this.request<ITweetSearchResponse>(resource, {
			filter: filter,
			count: count,
			cursor: cursor,
		});

		// Deserializing response
		const data = Extractors[resource](response.data);

		// Sorting the tweets by date, from recent to oldest
		data.list.sort((a, b) => new Date(b.createdAt).valueOf() - new Date(a.createdAt).valueOf());

		return data;
	}

	/**
	 * Set the metadata (alt text, sensitive content warnings, etc.) of an uploaded media item.
	 *
	 * @param args - The id of the uploaded media item, and the metadata to set for it.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt, SensitiveWarning } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Uploading a file called mountains.jpg and setting its metadata
	 * rettiwt.tweet.upload('mountains.jpg')
	 * .then(id => rettiwt.tweet.setMediaMetadata(id, {
	 * 	altText: 'A snowy mountain range at sunrise',
	 * 	sensitiveWarning: [SensitiveWarning.OTHER],
	 * 	allowDownload: false,
	 * 	blockGrokEdit: true,
	 * }))
	 * .then(() => {
	 * 	console.log('Metadata set');
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 *
	 * @remarks
	 *
	 * - The media must first be uploaded using {@link TweetService.upload}, and the metadata must be set
	 * before the media is included in a posted tweet.
	 * - Only the specified options are sent. Omitted options keep their default values.
	 */
	public async setMediaMetadata(id: string, args: Omit<IMediaMetadataArgs, 'id'>): Promise<boolean> {
		await this.request<void>(ResourceType.MEDIA_METADATA_CREATE, { mediaMetadata: { ...args, id } });

		return true;
	}

	/**
	 * Stream tweets in pseudo real-time using a filter.
	 *
	 * @param filter - The filter to be used for searching the tweets.
	 * @param pollingInterval - The interval in milliseconds to poll for new tweets. Default interval is 60000 ms.
	 *
	 * @returns An async generator that yields matching tweets as they are found.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Creating a function that streams all new tweets from the user 'user1'
	 * async function streamTweets() {
	 * 	try {
	 * 		// Awaiting for the tweets returned by the AsyncGenerator returned by the method
	 * 		for await (const tweet of rettiwt.tweet.stream({ fromUsers: ['user1'] }, 5000)) {
	 * 			console.log(tweet.fullText);
	 * 		}
	 * 	}
	 * 	catch (err) {
	 * 		console.log(err);
	 * 	}
	 * }
	 *
	 * // Calling the function
	 * streamTweets();
	 * ```
	 */
	public async *stream(filter: ITweetFilter, pollingInterval = 60000): AsyncGenerator<Tweet> {
		const startDate = new Date();

		let cursor: string | undefined = undefined;
		let sinceId: string | undefined = undefined;
		let nextSinceId: string | undefined = undefined;

		while (true) {
			// Pause execution for the specified polling interval before proceeding to the next iteration
			await new Promise((resolve) => setTimeout(resolve, pollingInterval));

			// Search for tweets
			const tweets = await this.search({ ...filter, startDate: startDate, sinceId: sinceId }, undefined, cursor);

			// Yield the matching tweets
			for (const tweet of tweets.list) {
				yield tweet;
			}

			// Store the most recent tweet ID from this batch
			if (tweets.list.length > 0 && cursor === undefined) {
				nextSinceId = tweets.list[0].id;
			}

			// If there are more tweets to fetch, adjust the cursor value
			if (tweets.list.length > 0 && tweets.next) {
				cursor = tweets.next;
			}
			// Else, start the next iteration from this batch's most recent tweet
			else {
				sinceId = nextSinceId;
				cursor = undefined;
			}
		}
	}

	/**
	 * Unbookmark a tweet.
	 *
	 * @param id - The ID of the target tweet.
	 *
	 * @returns Whether unbookmarking was successful or not.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Unbookmarking the tweet with id '1234567890'
	 * rettiwt.tweet.unbookmark('1234567890')
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 */
	public async unbookmark(id: string): Promise<boolean> {
		const resource = ResourceType.TWEET_UNBOOKMARK;

		// Unliking the tweet
		const response = await this.request<ITweetUnbookmarkResponse>(resource, { id: id });

		// Deserializing the response
		const data = Extractors[resource](response.data) ?? false;

		return data;
	}

	/**
	 * Unlike a tweet.
	 *
	 * @param id - The ID of the target tweet.
	 *
	 * @returns Whether unliking was successful or not.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Unliking the Tweet with id '1234567890'
	 * rettiwt.tweet.unlike('1234567890')
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 */
	public async unlike(id: string): Promise<boolean> {
		const resource = ResourceType.TWEET_UNLIKE;

		// Unliking the tweet
		const response = await this.request<ITweetUnlikeResponse>(resource, { id: id });

		// Deserializing the response
		const data = Extractors[resource](response.data) ?? false;

		return data;
	}

	/**
	 * Unpost a tweet.
	 *
	 * @param id - The ID of the target tweet.
	 *
	 * @returns Whether unposting was successful or not.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Unposting the Tweet with id '1234567890'
	 * rettiwt.tweet.unpost('1234567890')
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 */
	public async unpost(id: string): Promise<boolean> {
		const resource = ResourceType.TWEET_UNPOST;

		// Unposting the tweet
		const response = await this.request<ITweetUnpostResponse>(resource, { id: id });

		// Deserializing the response
		const data = Extractors[resource](response.data) ?? false;

		return data;
	}

	/**
	 * Unretweet a tweet.
	 *
	 * @param id - The ID of the target tweet.
	 *
	 * @returns Whether unretweeting was successful or not.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Unretweeting the Tweet with id '1234567890'
	 * rettiwt.tweet.unretweet('1234567890')
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 */
	public async unretweet(id: string): Promise<boolean> {
		const resource = ResourceType.TWEET_UNRETWEET;

		// Unretweeting the tweet
		const response = await this.request<ITweetUnretweetResponse>(resource, { id: id });

		// Deserializing the response
		const data = Extractors[resource](response.data) ?? false;

		return data;
	}

	/**
	 * Unschedule a tweet.
	 *
	 * @param id - The ID of the scheduled tweet.
	 *
	 * @returns Whether unscheduling was successful or not.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Unscheduling the Tweet with id '1234567890'
	 * rettiwt.tweet.unschedule('1234567890')
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 */
	public async unschedule(id: string): Promise<boolean> {
		const resource = ResourceType.TWEET_UNSCHEDULE;

		// Unscheduling the tweet
		const response = await this.request<ITweetUnscheduleResponse>(resource, { id: id });

		// Deserializing the response
		const data = Extractors[resource](response.data) ?? false;

		return data;
	}

	/**
	 * Upload a media file to Twitter.
	 *
	 * @param media - The path or ArrayBuffer to the media file to upload.
	 *
	 * @returns The ID of the uploaded media.
	 *
	 * @example
	 *
	 * ```ts
	 * import { Rettiwt } from 'rettiwt-api';
	 *
	 * // Creating a new Rettiwt instance using the given 'API_KEY'
	 * const rettiwt = new Rettiwt({ apiKey: API_KEY });
	 *
	 * // Uploading a file called mountains.jpg
	 * rettiwt.tweet.upload('mountains.jpg')
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 *
	 * @remarks
	 *
	 * - The uploaded media exists for 24 hrs within which it can be included in a tweet to be posted.
	 * If not posted in a tweet within this period, the uploaded media is removed.
	 * - Instead of a path to the media, an ArrayBuffer containing the media can also be uploaded.
	 * - Use `options.mediaCategory` (e.g. `tweet_gif` or `dm_gif`) for silent looping mp4 files that should behave as GIFs.
	 */
	public async upload(media: string | ArrayBuffer, options?: Pick<IUploadArgs, 'mediaCategory'>): Promise<string> {
		// INITIALIZE
		const size = typeof media == 'string' ? statSync(media).size : media.byteLength;
		const id: string = (
			await this.request<IMediaInitializeUploadResponse>(ResourceType.MEDIA_UPLOAD_INITIALIZE, {
				upload: { size: size, mediaCategory: options?.mediaCategory },
			})
		).data.media_id_string;

		// APPEND
		await this.request<unknown>(ResourceType.MEDIA_UPLOAD_APPEND, { upload: { id: id, media: media } });

		// FINALIZE
		await this.request<unknown>(ResourceType.MEDIA_UPLOAD_FINALIZE, { upload: { id: id } });

		return id;
	}
}
