# NOVARA Intelligent — assistant message persistence

**Status:** Implemented on a feature branch; pending CI and review. No generation route calls this function, no provider request is enabled, and no connected Supabase migration has been applied.

## Persistence contract

- Every assistant message must reference exactly one committed usage reservation.
- Assistant output supports up to 64,000 characters; user prompts remain capped at 12,000 characters. The limits differ because token-to-character ratios vary by provider and model.
- The reservation must have a corresponding durable usage event before an assistant response can be appended.
- The provider/model is copied from the reservation; callers cannot choose a different model during message persistence.
- The reservation ID is unique on the message table, making retries idempotent.
- Repeating the same append returns the existing message. Reusing the reservation with different response content is rejected.
- A reservation that has not committed usage cannot produce an assistant message.
- If the conversation was deleted while a provider request was in flight, the usage event remains for accounting, but the response is not attached to a deleted thread.

## Security

- Authenticated clients can insert user-role prompts only.
- Authenticated clients have no insert privilege on the reservation-link column.
- Assistant messages require a non-null usage reservation ID at the database constraint level.
- The append function is SECURITY DEFINER, uses an empty search_path, verifies the service-role JWT claim, and is executable only by service_role.
- service_role has no direct INSERT privilege on the message table; it must use the narrow append RPC.
- The function derives owner, conversation and model from the locked reservation row. It does not accept these values from the caller.

## Intended request sequence

1. Authenticate user and validate the conversation.
2. Reserve usage with a provider/model-bound idempotency key.
3. Call the provider.
4. Commit provider usage (or conservative reserved estimates if provider metadata is missing).
5. Append the assistant response against the committed reservation.
6. If the append response is lost, retry with the same reservation ID and content; the function returns the existing message.

This ordering ensures usage is recorded before a response becomes part of chat history. It does not yet implement the provider request itself.

## Deliberately disabled

- No prompt submission or generation route is added.
- No provider key or service-role key is configured.
- No policy limits are seeded.
- No connected Supabase migration or production deployment is performed.
