import { IBookmarkFolder } from './BookmarkFolder';
import { IConversation } from './Conversation';
import { IDirectMessage } from './DirectMessage';
import { IJob } from './Job';
import { IList } from './List';
import { INotification } from './Notification';
import { ITweet } from './Tweet';
import { IUser } from './User';

/**
 * The data that is fetched batch-wise using a cursor.
 *
 * @typeParam T - Type of data to be stored.
 *
 * @public
 */
export interface ICursoredData<
	T extends IDirectMessage | IConversation | INotification | ITweet | IUser | IList | IBookmarkFolder | IJob,
> {
	/** The batch of data of the given type. */
	list: T[];

	/** The cursor to the next batch of data. */
	next: string;

	/**
	 * The cursor to the previous (more recent) batch of data, when the endpoint provides a top cursor.
	 * Empty string when the endpoint does not return one.
	 */
	previous: string;
}
