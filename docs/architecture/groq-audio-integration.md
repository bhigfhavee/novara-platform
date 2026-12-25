# Groq audio integration — development foundation

Status: proposed provider allocation; internal adapter implemented, inactive. 2026-12-24.

JAYJAYTGG directed that Cloudflare remain assigned to NOVARA Intelligent and that Groq and Google be evaluated separately. No company-wide permanent allocation or paid expenditure is approved here.

Groq is intended initially for audio transcription in future Video Studio and Business workflows; Education requires age/privacy review. Google Gemini's existing adapter remains inactive and is a candidate for future multimodal processing.

Implementation: internal Groq transcription adapter using the fixed HTTPS endpoint, server-only credentials, explicit disabled-by-default flag, allowlisted Whisper models, 25 MB upload limit, language validation, timeout, no automatic retries, sanitized errors and provider duration when available. No route, UI, database writes or Cloudflare changes. The extension check is not content validation.

Before any live exposure (CRITICAL): confirm account free plan and organization quotas, approved terms and privacy; validate actual audio format and duration server-side; reserve billable audio seconds (minimum ten seconds per request) against durable per-user and aggregate limits before invocation; reconcile actual usage or conservatively retain uncertain reservations; require authenticated tenant ownership, upload protections, consent and retention controls. Do not rely on file size or provider-reported duration alone for pre-call metering. Use synthetic audio for approved smoke testing only. No API keys in source or chat.

Official references: https://console.groq.com/docs/speech-to-text and https://console.groq.com/docs/rate-limits.

Default turbo model and 25 MB ceiling are reversible engineering choices, not product entitlements. Mock tests do not establish live availability. No customer access until release gates pass.
