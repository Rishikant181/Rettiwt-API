import { ChatWithJuicebox, ResolvePublicKeys } from '@xdevplatform/chat-xdk';

import { IXChatConversationData } from '../types/raw/dm/XChatInitialPage';
import {
	IXChatDecryptEventsParams,
	IXChatDecryptor,
	IXChatDecryptResult,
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
	private readonly _conversationData = new Map<string, IXChatConversationData>();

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
	 * decryptEventsAsync fetches the public keys the batch is missing through the
	 * hook (setResolvePublicKeys): when a hook is set and `params` passes no
	 * signing keys, the hook is called once for missingPublicKeys of the
	 * result, what it returns is added with addPublicKeys, and the batch is
	 * decrypted once more. A user the hook has no keys for stays in the
	 * result's `missingSigningKeys`.
	 *
	 * Without a hook, or when `params` passes signing keys, resolves to what
	 * decryptEvents returns. Rejects with what the hook throws.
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
	public getConversationData(conversationId: string): IXChatConversationData | undefined {
		return this._conversationData.get(conversationId);
	}

	/** Clear private and cached material while keeping the session reusable. */
	public lock(): void {
		this._chat.lock();
		this._conversationData.clear();
	}

	/** Set IXChatInitialPageItem for conversationId into the cache */
	public setConversationData(conversationId: string, item: IXChatConversationData): void {
		this._conversationData.set(conversationId, item);
	}

	/**
	 * Set the hook that fetches users' public keys, or remove it with `null`.
	 * With a hook set:
	 *
	 * - decryptEventsAsync, when it is passed no signing keys, calls the hook
	 *   for missingPublicKeys of its result, adds what it returns, and
	 *   decrypts the batch once more.
	 * - prepareConversationKeyChangeAsync, prepareGroupCreateAsync,
	 *   prepareGroupMembersChangeAsync and prepareGroupMembersRemoveAsync,
	 *   when they are passed no `publicKeys`, call it for the members they
	 *   encrypt to who have no stored key, and add what it returns.
	 *
	 * Only those five methods call the hook: every other method, the ones
	 * they are named after included, never does. The hook is not called again
	 * within a minute for a key it did not bring.
	 *
	 * Setting a hook turns the key cache on (setCacheKeys); turn it off again
	 * afterwards to keep it off. Removing the hook leaves the cache as it is.
	 * Throws a `ChatXdkError` of kind `invalidInput` for anything but a
	 * function or `null`.
	 */
	public setResolvePublicKeys(resolvePublicKeys: ResolvePublicKeys): void {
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
