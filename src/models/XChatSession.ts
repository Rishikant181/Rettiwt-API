import { ChatWithJuicebox } from '@xdevplatform/chat-xdk';

import { IXChatInboxPageConversationData } from '../types/raw/dm/InitialXChatPage';
import {
	IXChatDecryptEventsParams,
	IXChatDecryptor,
	IXChatDecryptResult,
	IXChatResolvePublicKeys,
	IXChatSessionOptions,
	IXChatSigningKey,
} from '../types/XChatSession';

/**
 * An XChat cryptographic session backed by X's official Chat XDK.
 *
 * @see {@link https://github.com/xdevplatform/chat-xdk | Chat XDK on GitHub}
 *
 * @public
 */
export class XChatSession implements IXChatDecryptor {
	private readonly _chat: ChatWithJuicebox;

	// conversationId -> IXChatConversationData
	private readonly _conversationData = new Map<string, IXChatInboxPageConversationData>();

	private constructor(chat: ChatWithJuicebox) {
		this._chat = chat;
	}

	/** Whether the identity key required for conversation-key recovery is loaded. */
	public get isUnlocked(): boolean {
		return this._chat.hasIdentityKey();
	}

	/** Create a locked session with identity, verification, and versioned caching configured. */
	public static async create(options: IXChatSessionOptions): Promise<XChatSession> {
		const { createChat } = await import('@xdevplatform/chat-xdk');
		const chat = await createChat({
			getAuthToken: options.getAuthToken,
			juiceboxConfig: options.juiceboxConfig,
		});

		chat.setIdentity({ userId: options.userId, signingKeyVersion: options.signingKeyVersion });
		chat.setCacheKeys(true);
		if (options.signingKeys) {
			chat.setSigningKeys(options.signingKeys);
		}

		return new XChatSession(chat);
	}

	/** Decrypt messages and recover conversation keys from key-change events. */
	public decryptEvents(events: string[], signingKeys?: IXChatSigningKey[] | null): IXChatDecryptResult {
		const result = this._chat.decryptEvents({ events, signingKeys });
		return {
			messages: result.events,
			events: result.events,
			errors: result.errors,
			conversationKeys: result.conversationKeys,
			unverifiedKeyChanges: result.unverifiedKeyChanges,
			undecryptableKeyChanges: result.undecryptableKeyChanges,
			rejectedSigningKeys: result.rejectedSigningKeys,
			missingSigningKeys: result.missingSigningKeys,
		};
	}

	/**
	 * decryptEventsAsync without signing keys in `params` fetches the
	 * public keys the batch is missing through the hook set by `setResolvePublicKeys`
	 *  If the hooks throws, decryptEventsAsync rejects with it
	 */
	public async decryptEventsAsync(params: IXChatDecryptEventsParams): Promise<IXChatDecryptResult> {
		const result = await this._chat.decryptEventsAsync(params);
		return {
			messages: result.events,
			events: result.events,
			errors: result.errors,
			conversationKeys: result.conversationKeys,
			unverifiedKeyChanges: result.unverifiedKeyChanges,
			undecryptableKeyChanges: result.undecryptableKeyChanges,
			rejectedSigningKeys: result.rejectedSigningKeys,
			missingSigningKeys: result.missingSigningKeys,
		};
	}

	/** Permanently release the session, its key material and cached data. */
	public free(): void {
		this._chat.free();
		this._conversationData.clear();
	}

	/** Get the cached IXChatInitialPageItem for conversationId */
	public getConversationData(conversationId: string): IXChatInboxPageConversationData | undefined {
		return this._conversationData.get(conversationId);
	}

	/** Clear private and cached material while keeping the session reusable. */
	public lock(): void {
		this._chat.lock();
		this._conversationData.clear();
	}

	/** Set IXChatInitialPageItem for conversationId into the cache */
	public setConversationData(conversationId: string, item: IXChatInboxPageConversationData): void {
		this._conversationData.set(conversationId, item);
	}

	/**
	 * Set the hook to get the missing keys on demand. Passing `null` will
	 * remove an already set hook. See `decryptEventsAsync`.
	 *
	 * Setting a hook automatically calls `setCacheKeys(true)` in the decryptor.
	 * Throws if the resolvePublicKeys argument is not a function or null.
	 */
	public setResolvePublicKeys(resolvePublicKeys: IXChatResolvePublicKeys): void {
		this._chat.setResolvePublicKeys(resolvePublicKeys);
	}

	/** Replace the public signing keys used to verify incoming events. */
	public setSigningKeys(signingKeys: IXChatSigningKey[]): void {
		this._chat.setSigningKeys(signingKeys);
	}

	/** Recover the account's private XChat keys from secure backup. */
	public async unlock(pin: string | Uint8Array): Promise<void> {
		await this._chat.unlock(pin);
	}
}
