/* eslint-disable @typescript-eslint/naming-convention */

export interface IXChatInitialPageResponse {
	data: {
		get_initial_chat_page: GetInitialChatPage;
	};
}

interface GetInitialChatPage {
	__typename: 'XChatGetInboxPageResponse'; // "XChatGetInboxPageResponse"
	enabled_grok_bot_in_x_chat: boolean;
	grok_bot_prompt: GrokBotPrompt;
	inboxCursor: InboxCursor;
	items: IXChatConversationData[];
	latest_user_metadata_message_event: string;
	max_user_sequence_id: string;
	message_pull_version: number;
	message_requests_count: number;
	message_requests_info: MessageRequestsInfo;
	user_metadata_snapshot: UserMetadataSnapshot;
	username_change_warning_body: string; 	// "Confirm their identity before continuing"
	username_change_warning_header: string; // "Username changed recently. "
	username_change_warning_text: string;		// "Username recently changed. Confirm their identity before continuing."
}

export interface IXChatConversationData {
	__typename: string; 										// "XChatGetInboxPageConversationData"
	conversation_detail: ConversationDetail;
	has_more: boolean;
	is_deleted_by_viewer: boolean;
	latest_conversation_key_change_events: string[];
	latest_message_events: string[];
	latest_notifiable_message_create_event: string;
	latest_read_events_per_participant: LatestReadEventsPerParticipant[];
}

interface UserMetadataSnapshot {
	__typename: string; 										// "XChatUserMetadataFieldSnapshot"
	nicknames_event: string;
	pinned_conversations_event: string;
	verified_users_event: string;
}

interface MessageRequestsInfo {
	__typename: string;
	unseen_count: number;
}

interface LatestReadEventsPerParticipant {
	__typename: string; 										// "XChatParticipantReadEvent"
	latest_mark_conversation_read_event: string;
	participant_id_results: RestIdResult;
}

interface ConversationDetail {
	__typename: string; 										// "XChatDirectConversationDetail" | "XChatGroupConversationDetail"
	conversation_id: string;
	is_archived: boolean;
	is_muted: boolean;
	participants_results: ParticipantsResult[];
	group_admins_results?: RestIdResult[];
	group_created_by_user_results?: GroupCreatedByUserResults;
	group_members_results?: RestIdResult[];
	group_metadata?: GroupMetadata;
	group_removed_users_results?: RestIdResult[];
	latest_group_title_change_message_event?: string;
}

interface GroupMetadata {
	__typename: string; 										// "XChatGroupMetadata"
	admin_settings?: AdminSettings;
	group_avatar_url: string;
	group_name: string;
	updated_at_msec: string;
	group_invite_details?: GroupInviteDetails;
}

interface GroupInviteDetails {
	__typename: string; 										// "XChatGroupInviteDetails"
	conversation_id: string;
	group_avatar_url: string;
	group_name: string;
	invite_url: string;
	token: string;
	welcome_message: string;
}

interface AdminSettings {
	__typename: string; 										// "XChatGroupAdminSettings"
	add_member: boolean;
	block_screen_capture: boolean;
	edit_group_info: boolean;
	edit_message_ttl: boolean;
	send_message: boolean;
	start_call: boolean;
}

interface GroupCreatedByUserResults {
	__typename: string; 										// "UserResults"
	rest_id: string;
	result: UserResult;
}

interface RestIdResult {
	__typename: string; 										// "UserResults"
	rest_id: string;
}

interface ParticipantsResult {
	__typename: string; 										// "UserResults"
	rest_id: string;
	result: UserResult;
}

interface UserResult {
	__typename: string; 										// "User"
	about_profile?: AboutProfile;
	avatar: Avatar;
	can_pay: boolean;
	chat_permissions: Chatpermissions;
	core: Core;
	has_welcome_message: boolean;
	identity_profile_labels_highlighted_label: IdentityProfileLabelsHighlightedLabel;
	privacy: Privacy;
	profile_image_shape: string;
	relationship_counts: RelationshipCounts;
	rest_id: string;
	super_followed_by: boolean;
	verification: Verification;
}

interface Verification {
	__typename: string; 										// "UserVerification"
	is_blue_verified: boolean;
	is_verified_organization: boolean;
	is_verified_organization_affiliate: boolean;
	verified: boolean;
	verified_type?: string;
}

interface RelationshipCounts {
	__typename: string; 										// "UserRelationshipCounts"
	followers: number;
}

interface Privacy {
	__typename: string; 										// "UserPrivacy"
	protected: boolean;
	suspended: boolean;
}

interface IdentityProfileLabelsHighlightedLabel {
	__typename: string; 										// "HighlightedUserLabelResponse"
	label?: Label;
}

interface Label {
	__typename: string; 										// "HighlightedUserLabel"
	badge: Badge;
	description: string;
	url: Url;
	user_label_display_type: string;
	user_label_type: string;
}

interface Url {
	url: string;
	url_type: string;
}

interface Badge {
	url: string;
}

interface Core {
	__typename: string; 										// "UserCore"
	created_at_ms: number;
	name: string;
	screen_name: string;
}

interface Chatpermissions {
	__typename: string; 										// "UserDMPermissions"
	can_be_added_to_group?: boolean;
	can_dm: boolean;
	can_dm_on_xchat: boolean;
	can_dm_reason: string;
	dm_blocking: boolean;
	has_public_key?: boolean;
	is_trusted?: boolean;
	passes_premium_check: boolean;
}

interface Avatar {
	__typename: string; 										// "UserAvatar"
	image_url: string;
}

interface AboutProfile {
	__typename: string; 										// "AboutProfile"
	username_changes: UsernameChanges;
}

interface UsernameChanges {
	__typename: string; 										// "UsernameChanges"
	last_changed_at_msec?: string;
}

interface InboxCursor {
	__typename: string; 										// "XChatGetInboxPageContinueCursor"
	cursor_id: string;
	graph_snapshot_id: string;
}

interface GrokBotPrompt {
	__typename: string; 										// "XChatGrokBotPrompt"
	preview: string;
	title: string;
	unread_badge: boolean;
}
