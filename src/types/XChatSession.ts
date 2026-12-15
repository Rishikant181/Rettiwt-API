/** A 32-byte XChat conversation key, encoded as bytes, hexadecimal, base64, or base64url. */
export type XChatConversationKey = string | Uint8Array;

/** Resolves a conversation key on demand without requiring Rettiwt to persist it. */
export type XChatConversationKeyProvider = (
	conversationId: string,
) => XChatConversationKey | undefined | Promise<XChatConversationKey | undefined>;

/** A registered public signing key used to verify incoming XChat events. */
export interface IXChatSigningKey {
	userId: string;
	publicKeyVersion: string;
	publicKey: string;
	identityPublicKey: string;
	identityPublicKeySignature: string;
}

export interface IXChatEvent {
	type: string;
	id?: string;
	sequenceId?: string;
	senderId?: string;
	conversationId?: string;
	createdAtMsec?: number;
	content?: { text?: string };
	attachments?: Array<{
		legacyMediaPreviewUrl?: string;
		legacyMediaUrlHttps?: string;
		url?: string;
	}>;
}

export interface IXChatDecryptedEvent {
	/** The decrypted event. */
	event: IXChatEvent;
	/** Original base64 event string (for reference). */
	originalB64?: string;
}

export interface IXChatConversationKeyResult {
	keys: IXChatConversationKeyMap;
	keysByConversation: { [conversationId: string]: IXChatConversationKeyMap };
	latestVersion: string | null;
	latestVersions: { [conversationId: string]: string };
}

export type IXChatConversationKeyMap = { [version: string]: Uint8Array };

export interface IXChatUnverifiedKeyChange {
	/** Why its signature did not verify. */
	reason: 'missingSigningKey' | 'rejectedSigningKey' | 'invalidSignature' | 'unverifiable';
	/**
	 * Whether its key was left out of `conversationKeys`, so the messages of
	 * its conversation under that key version did not decrypt. A key that was
	 * kept decrypts messages but never becomes the version to encrypt with.
	 */
	keyDropped: boolean;
	conversationId: string | null;
	conversationKeyVersion: string;
	senderId: string | null;
	publicKeyVersion: string | null;
}

export interface IXChatUndecryptableKeyChange {
	reason: 'locked' | 'notARecipient' | 'otherKeyVersion' | 'decryptionFailed';
	conversationId: string | null;
	conversationKeyVersion: string;
	senderId: string | null;
}

export interface IXChatRejectedSigningKey {
	userId: string;
	publicKeyVersion: string;
}

export interface IXChatMissingSigningKey {
	userId: string;
	publicKeyVersion: string;
}

export interface IXChatDecryptResult {
	/** @deprecated Prefer `events`. Kept for backward compatibility. */
	messages: Array<{ event: IXChatEvent; originalB64?: string }>;
	/** The events that decrypted, in batch order, of every event type. */
	events: IXChatDecryptedEvent[];
	/** Extracted conversation keys (for caching). */
	conversationKeys: IXChatConversationKeyResult;
	/**
	 * Event index → error message, for each event left out of `events`: one
	 * that failed, or one decrypt drops, such as a member removal's title or
	 * description re-encrypted under the new key.
	 */
	errors: { [index: string]: string };
	/**
	 * Event index → key change, for each key change whose signature did not
	 * verify: why, and whether its key was dropped.
	 */
	unverifiedKeyChanges: { [index: string]: IXChatUnverifiedKeyChange };
	/**
	 * Event index → key change, for each key change whose conversation key
	 * this identity could not decrypt: why. Such a key change gives the batch
	 * no key, so the messages of its conversation under its key version did
	 * not decrypt.
	 */
	undecryptableKeyChanges: { [index: string]: IXChatUndecryptableKeyChange };
	/**
	 * Signing key index → signing key, for each of the signing keys the call
	 * verified with (`signingKeys`, or the stored ones when it was given none)
	 * that it left out because its identity binding does not verify. An event
	 * signed with such a key does not verify.
	 */
	rejectedSigningKeys: { [index: string]: IXChatRejectedSigningKey };
	/**
	 * Event index → signing key, for each signed event, of any type, whose
	 * sender's signing key at the version it names was not among the signing
	 * keys the call verified with. Under the default reject-unverified policy
	 * such an event is in `errors`; otherwise it is in `events`, unverified. A
	 * key change listed here is also in `unverifiedKeyChanges` when this
	 * identity decrypted its key. missingPublicKeys reads the users to fetch
	 * keys for from this map.
	 */
	missingSigningKeys: { [index: string]: IXChatMissingSigningKey };
}

export interface IXChatDecryptEventsParams {
	events: string[];
	signingKeys?: IXChatSigningKey[] | null;
}

export interface IXChatPublicKeyRecord {
	publicKeyVersion?: string | number | null;
	publicKey?: string | null;
	signingPublicKey?: string | null;
	identityPublicKeySignature?: string | null;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	[field: string]: any;
}

export type IXChatPublicKeyRecords = { [userId: string]: IXChatPublicKeyRecord[] };
export type IXChatResolvePublicKeys = (userIds: string[]) => IXChatPublicKeyRecords | Promise<IXChatPublicKeyRecords>;

/** The session capabilities required to decrypt XChat conversation history. */
export interface IXChatDecryptor {
	readonly isUnlocked: boolean;
	decryptEvents(events: string[]): IXChatDecryptResult;
}

/** An XChat decryptor whose signature-verification keys can be refreshed. */
export interface IXChatSession extends IXChatDecryptor {
	free(): void;
	lock(): void;
	setSigningKeys(signingKeys: IXChatSigningKey[]): void;
}

/** Options used to create a PIN-backed XChat session. */
export interface IXChatSessionOptions {
	juiceboxConfig: string;
	getAuthToken: (realmId: string) => Promise<string>;
	userId: string;
	signingKeyVersion: string;
	signingKeys?: IXChatSigningKey[];
}
