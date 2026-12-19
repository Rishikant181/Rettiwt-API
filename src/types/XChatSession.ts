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

/** The decrypted event */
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
	/** Why verification failed. */
	reason: 'missingSigningKey' | 'rejectedSigningKey' | 'invalidSignature' | 'unverifiable';
	/**
	 * Was the key dropped? The messages under that key version did not decrypt.
	 * A key that was not dropped does decrypt but will not be used for
	 * encryption.
	 */
	keyDropped: boolean;
	conversationId: string | null;
	conversationKeyVersion: string;
	senderId: string | null;
	publicKeyVersion: string | null;
}

/**
 * A key change for which the current user's identity couldn’t decrypt the
 * conversation key
 */
export interface IXChatUndecryptableKeyChange {
	reason: 'locked' | 'notARecipient' | 'otherKeyVersion' | 'decryptionFailed';
	conversationId: string | null;
	conversationKeyVersion: string;
	senderId: string | null;
}

/**
 * `identityPublicKeySignature` did not match `identityPublicKey`.
 */
export interface IXChatRejectedSigningKey {
	userId: string;
	publicKeyVersion: string;
}

/**
 * An event's signature could not be verified because decryptEvents did
 * not have the signing key.
 */
export interface IXChatMissingSigningKey {
	userId: string;
	publicKeyVersion: string;
}

export interface IXChatDecryptResult {
	/** @deprecated Prefer `events`. Kept for backward compatibility. */
	messages: Array<{ event: IXChatEvent; originalB64?: string }>;
	/** The decrypted events in original order. */
	events: IXChatDecryptedEvent[];
	/** Extracted conversation keys (for caching). */
	conversationKeys: IXChatConversationKeyResult;
	/**
	 * Maps an event index to an error message.
	 * Event index → error message, for each event left out of `events`: one
	 * that failed, or one decrypt drops, such as a member removal's title or
	 * description re-encrypted under the new key.
	 */
	errors: { [index: string]: string };
	/**
	 * Maps an event index to a key change of which the signature did not verify.
	 */
	unverifiedKeyChanges: { [index: string]: IXChatUnverifiedKeyChange };
	/**
	 * Maps an event index to a key change this user could not decrypt.
	 * The messages that were encrypted with this key were not decrypted
	 * as a result.
	 */
	undecryptableKeyChanges: { [index: string]: IXChatUndecryptableKeyChange };
	/**
	 * Maps a signing key index to a signing key that was rejected because
	 * the identity did not match. Events signed with the key do not verify
	 * either.
	 */
	rejectedSigningKeys: { [index: string]: IXChatRejectedSigningKey };
	/**
	 * Maps an event index to a signing key version that was not in the provided
	 * signing keys.
	 *
	 * With the default reject-unverified policy this event is in `errors`.
	 * Otherwise it appears in `events` as unverified. If this identity decrypted
	 * the key for a key change listed here, that change also appears in
	 * `unverifiedKeyChanges`. `missingPublicKeys` uses this map to determine
	 * which users’ keys to fetch.
	 */
	missingSigningKeys: { [index: string]: IXChatMissingSigningKey };
}

/** Parameters for decryptEventsAsync. */
export interface IXChatDecryptEventsParams {
	events: string[];
	signingKeys?: IXChatSigningKey[] | null;
}

/** A public-key record */
export interface IXChatPublicKeyRecord {
	publicKeyVersion?: string | number | null;
	publicKey?: string | null;
	signingPublicKey?: string | null;
	identityPublicKeySignature?: string | null;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	[field: string]: any;
}

/** Users' public keys: each user's records, by user id. */
export type IXChatPublicKeyRecords = { [userId: string]: IXChatPublicKeyRecord[] };

/** A hook that fetches public keys on demand. */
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
