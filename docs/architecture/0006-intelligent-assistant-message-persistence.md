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
4. Call `public.finalize_intelligent_response` with actual provider usage (or conservative reserved estimates if provider metadata is missing) and the response content. The RPC commits the usage event and appends the assistant message in one database transaction.
5. If the finalization response is lost, retry with the same reservation ID, provider/model, usage counts and content; the function returns the existing event and message.

This atomic finalization prevents a partial state where usage is committed but the assistant message is missing, or vice versa. Separate commit/append RPCs remain available for controlled recovery. It does not yet implement the provider request itself.

## Deliberately disabled

- No prompt submission or generation route is added.
- No provider key or service-role key is configured.
- No policy limits are seeded.
- No connected Supabase migration or production deployment is performed.
