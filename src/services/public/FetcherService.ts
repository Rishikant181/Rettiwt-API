import { AxiosError, AxiosResponse, isAxiosError } from 'axios';
import { Cookie } from 'cookiejar';
import { parseHTML } from 'linkedom';
import { ClientTransaction } from 'x-client-transaction-id';

import { AllowGuestAuthenticationGroup, FetchResourcesGroup, PostResourcesGroup } from '../../collections/Groups';
import { Requests } from '../../collections/Requests';
import { ApiErrors } from '../../enums/Api';
import { LogActions } from '../../enums/Logging';
import { ResourceType } from '../../enums/Resource';
import { FetchArgs } from '../../models/args/FetchArgs';
import { PostArgs } from '../../models/args/PostArgs';
import { AuthCredential } from '../../models/auth/AuthCredential';
import { TwitterError } from '../../models/errors/TwitterError';
import { RettiwtConfig } from '../../models/RettiwtConfig';
import { IFetchArgs } from '../../types/args/FetchArgs';
import { IPostArgs } from '../../types/args/PostArgs';
import { ITransactionHeader } from '../../types/auth/TransactionHeader';
import { IErrorHandler } from '../../types/ErrorHandler';
import { IErrorData } from '../../types/raw/base/Error';

import { AuthService } from '../internal/AuthService';
import { ErrorService } from '../internal/ErrorService';
import { LogService } from '../internal/LogService';

/**
 * Cached transaction client state, shared by all services using the same config.
 */
interface ITransactionCache {
	/** In-flight transaction client creation, so parallel requests share a single homepage fetch. */
	pending?: Promise<ClientTransaction>;

	/** Cached transaction client used to generate x-client-transaction-id headers. */
	transaction?: ClientTransaction;

	/** Timestamp (ms) at which the cached transaction client was created. */
	transactionAt: number;

	/** Incremented on invalidation, so in-flight creations started before it are not cached. */
	version: number;
}

/** How long a transaction client stays valid before the X homepage is fetched again (ms). */
const TransactionTtlMs = 10 * 60 * 1000;

/** Per-config transaction caches, so all services of a Rettiwt instance share one transaction client. */
const TransactionCaches = new WeakMap<RettiwtConfig, ITransactionCache>();

/**
 * The base service that handles all HTTP requests.
 *
 * @public
 */
export class FetcherService {
	/** The AuthService instance to use. */
	private readonly _auth: AuthService;

	/** The delay/delay function to use (ms). */
	private readonly _delay?: number | (() => number | Promise<number>);

	/** The service used to handle HTTP and API errors */
	private readonly _errorHandler: IErrorHandler;

	/** The config object. */
	protected readonly config: RettiwtConfig;

	/**
	 * @param config - The config object for configuring the Rettiwt instance.
	 */
	public constructor(config: RettiwtConfig) {
		LogService.enabled = config.logging ?? false;
		this.config = config;
		this._delay = config.delay;
		this._errorHandler = config.errorHandler ?? new ErrorService();
		this._auth = new AuthService(config);
	}

	/**
	 * Checks the authorization status based on the requested resource.
	 *
	 * @param resource - The requested resource.
	 *
	 * @throws An error if not authorized to access the requested resource.
	 */
	private _checkAuthorization(resource: ResourceType): void {
		// Logging
		LogService.log(LogActions.AUTHORIZATION, { authenticated: this.config.userId != undefined });

		// Checking authorization status
		if (!AllowGuestAuthenticationGroup.includes(resource) && this.config.userId == undefined) {
			throw new Error(ApiErrors.RESOURCE_NOT_ALLOWED);
		}
	}

	/**
	 * Returns the AuthCredentials based on the type of key present.
	 *
	 * @returns The generated AuthCredential
	 */
	private async _getCredential(): Promise<AuthCredential> {
		if (this.config.apiKey) {
			// Logging
			LogService.log(LogActions.GET, { target: 'USER_CREDENTIAL' });

			return new AuthCredential(
				AuthService.decodeCookie(this.config.apiKey)
					.split(';')
					.map((item) => new Cookie(item)),
			);
		} else {
			// Logging
			LogService.log(LogActions.GET, { target: 'NEW_GUEST_CREDENTIAL' });

			return this._auth.guest();
		}
	}

	/**
	 * Returns a reusable transaction client, fetching the X homepage only when the cache is empty or expired.
	 *
	 * @returns The transaction client to generate transaction IDs with.
	 */
	private async _getTransaction(): Promise<ClientTransaction> {
		const cache = this._getTransactionCache();

		if (cache.transaction && Date.now() - cache.transactionAt < TransactionTtlMs) {
			return cache.transaction;
		}

		if (!cache.pending) {
			const version = cache.version;

			const pending: Promise<ClientTransaction> = (async (): Promise<ClientTransaction> => {
				// Get the X homepage HTML document (using utility function)
				const document = await this._handleXMigration();

				// Create and initialize ClientTransaction instance
				const transaction = await ClientTransaction.create(document);

				// Only cache the transaction if the cache wasn't invalidated while it was being created
				if (cache.version === version) {
					cache.transaction = transaction;
					cache.transactionAt = Date.now();
				}

				return transaction;
			})().finally(() => {
				if (cache.pending === pending) {
					cache.pending = undefined;
				}
			});

			cache.pending = pending;
		}

		return cache.pending;
	}

	/**
	 * Returns the shared transaction cache of this instance's config, creating it when needed.
	 *
	 * @returns The transaction cache.
	 */
	private _getTransactionCache(): ITransactionCache {
		let cache = TransactionCaches.get(this.config);
		if (!cache) {
			cache = { transactionAt: 0, version: 0 };
			TransactionCaches.set(this.config, cache);
		}
		return cache;
	}

	/**
	 * Generates the header for the transaction ID.
	 *
	 * @param method - The target method.
	 * @param url - The target URL.
	 *
	 * @returns The header containing the transaction ID.
	 */
	private async _getTransactionHeader(method: string, url: string): Promise<ITransactionHeader> {
		// Getting the cached (or freshly created) transaction client
		const transaction = await this._getTransaction();

		// Getting the URL path excluding all params
		const path = new URL(url).pathname.split('?')[0].trim();

		// Generating the transaction ID
		const tid = await transaction.generateTransactionId(method.toUpperCase(), path);

		return {
			/* eslint-disable @typescript-eslint/naming-convention */
			'x-client-transaction-id': tid,
			/* eslint-enable @typescript-eslint/naming-convention */
		};
	}

	private async _handleXMigration(): Promise<Document> {
		// Fetch X.com homepage
		const homePageResponse = await this.config.instance.get<string>('https://x.com/i/jf/', {
			headers: this.config.headers,
		});

		// Parse HTML using linkedom
		let document = parseHTML(homePageResponse.data).document;

		// Check for migration redirection links
		const migrationRedirectionRegex = new RegExp(
			'(http(?:s)?://(?:www\\.)?(twitter|x){1}\\.com(/x)?/migrate([/?])?tok=[a-zA-Z0-9%\\-_]+)+',
			'i',
		);

		const metaRefresh = document.querySelector("meta[http-equiv='refresh']");
		const metaContent = metaRefresh ? metaRefresh.getAttribute('content') || '' : '';

		const migrationRedirectionUrl =
			migrationRedirectionRegex.exec(metaContent) || migrationRedirectionRegex.exec(homePageResponse.data);

		if (migrationRedirectionUrl) {
			// Follow redirection URL
			const redirectResponse = await this.config.instance.get<string>(migrationRedirectionUrl[0]);

			document = parseHTML(redirectResponse.data).document;
		}

		// Handle migration form if present
		const migrationForm =
			document.querySelector("form[name='f']") ||
			document.querySelector("form[action='https://x.com/x/migrate']");

		if (migrationForm) {
			const url = migrationForm.getAttribute('action') || 'https://x.com/x/migrate';
			const method = migrationForm.getAttribute('method') || 'POST';

			// Collect form input fields
			const requestPayload = new FormData();

			const inputFields = migrationForm.querySelectorAll('input');
			for (const element of Array.from(inputFields)) {
				const name = element.getAttribute('name');
				const value = element.getAttribute('value');
				if (name && value) {
					requestPayload.append(name, value);
				}
			}

			// Submit form using POST request
			const formResponse = await this.config.instance.request<string>({
				method: method,
				url: url,
				data: requestPayload,
				headers: {
					/* eslint-disable @typescript-eslint/naming-convention */

					'Content-Type': 'multipart/form-data',
					...this.config.headers,

					/* eslint-enable @typescript-eslint/naming-convention */
				},
			});

			document = parseHTML(formResponse.data).document;
		}

		// Return final DOM document
		return document;
	}

	/**
	 * Drops the cached transaction client, so the next request fetches a fresh one.
	 */
	private _invalidateTransaction(): void {
		const cache = TransactionCaches.get(this.config);
		if (cache) {
			cache.version++;
			cache.transaction = undefined;
			cache.transactionAt = 0;
			cache.pending = undefined;
		}
	}

	/**
	 * Validates the given args against the given resource.
	 *
	 * @param resource - The resource against which validation is to be done.
	 * @param args - The args to be validated.
	 *
	 * @returns The validated args.
	 */
	private _validateArgs(resource: ResourceType, args: IFetchArgs | IPostArgs): FetchArgs | PostArgs | undefined {
		if (FetchResourcesGroup.includes(resource)) {
			// Logging
			LogService.log(LogActions.VALIDATE, { target: 'FETCH_ARGS' });

			return new FetchArgs(args);
		} else if (PostResourcesGroup.includes(resource)) {
			// Logging
			LogService.log(LogActions.VALIDATE, { target: 'POST_ARGS' });

			return new PostArgs(args);
		}
	}

	/**
	 * Introduces a delay using the configured delay/delay function.
	 */
	private async _wait(): Promise<void> {
		// If no delay is set, skip
		if (this._delay == undefined) {
			return;
		}

		/** The delay (in ms) to use. */
		let delay = 0;

		// Getting the delay
		if (this._delay && typeof this._delay == 'number') {
			delay = this._delay;
		} else if (this._delay && typeof this._delay == 'function') {
			delay = await this._delay();
		}

		// Awaiting for the delay time
		await new Promise((resolve) => setTimeout(resolve, delay));
	}

	/**
	 * Makes an HTTP request according to the given parameters.
	 *
	 * @param resource - The requested resource.
	 * @param args - The args to be used for the request.
	 *
	 * @typeParam T - The type of the returned response data.
	 *
	 * @returns The raw Axios response.
	 *
	 * @example
	 *
	 * #### Fetching the raw details of a single user, using their username
	 * ```ts
	 * import { FetcherService, ResourceType } from 'rettiwt-api';
	 *
	 * // Creating a new FetcherService instance using the given 'API_KEY'
	 * const fetcher = new FetcherService({ apiKey: API_KEY });
	 *
	 * // Fetching the details of the User with username 'user1'
	 * fetcher.request(ResourceType.USER_DETAILS_BY_USERNAME, { id: 'user1' })
	 * .then(res => {
	 * 	console.log(res);
	 * })
	 * .catch(err => {
	 * 	console.log(err);
	 * });
	 * ```
	 */
	public async request<T = unknown>(resource: ResourceType, args: IFetchArgs | IPostArgs): Promise<AxiosResponse<T>> {
		/** The current retry number. */
		let retry = 0;

		/** The error, if any. */
		let error: unknown = undefined;

		// Logging
		LogService.log(LogActions.REQUEST, { resource: resource, args: args });

		// Checking authorization for the requested resource
		this._checkAuthorization(resource);

		// Validating args
		args = this._validateArgs(resource, args)!;

		// Getting credentials from key
		const cred: AuthCredential = await this._getCredential();

		// Getting request configuration
		const config = Requests[resource](args);

		// Setting additional request parameters
		config.headers = {
			...config.headers,
			...cred.toHeader(),
			...this.config.headers,
		};

		// Using retries for error 404
		do {
			// Sending the request
			try {
				// Getting and appending transaction information
				config.headers = {
					...(await this._getTransactionHeader(config.method ?? '', config.url ?? '')),
					...config.headers,
				};

				// Introducing a delay
				await this._wait();

				// Getting the response body
				const response = await this.config.instance<T>(config);
				const responseData = response.data;

				// Check for Twitter API errors in response body
				// Type guard to check if response contains errors
				const potentialErrorResponse = responseData as unknown as Partial<IErrorData>;
				if (
					potentialErrorResponse.errors &&
					Array.isArray(potentialErrorResponse.errors) &&
					(potentialErrorResponse.data === undefined ||
						JSON.stringify(potentialErrorResponse.data) === JSON.stringify({}))
				) {
					// Throw TwitterError using existing error class
					const axiosError = {
						response: {
							data: { errors: potentialErrorResponse.errors },
							status: 200,
						},
						message: potentialErrorResponse.errors[0]?.message ?? 'Twitter API Error',
						status: 200,
					} as AxiosError<IErrorData>;
					throw new TwitterError(axiosError);
				}

				// Calling the request middleware, if configured
				if (this.config.responseMiddleware !== undefined) {
					await this.config.responseMiddleware(response);
				}

				// Returning the response
				return response;
			} catch (err) {
				// If it's an error 404, retry
				if (isAxiosError(err) && err.status === 404) {
					error = err;

					// A stale transaction client also surfaces as 404 (e.g. X rotated its homepage keys),
					// so drop the cached client instead of reusing it on the next attempt
					this._invalidateTransaction();

					continue;
				}
				// Else, save the error and delegate error handling
				else {
					error = err;

					// The transaction client may be stale (e.g. X rotated its homepage keys), so refresh it next time
					this._invalidateTransaction();

					this._errorHandler.handle(err);
				}
			} finally {
				// Incrementing the number of retries done
				retry++;
			}
		} while (retry < this.config.maxRetries);

		/** If request not successful even after retries, throw the error */
		throw error;
	}
}
