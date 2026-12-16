# R11 — LLM integration in a static web app (Machi v2)

Research agent R11, started 2026-12-16 10:26 UTC. Read-level tags after every source: `[full text]`, `[abstract only]`, `[secondary: via <source>]`, plus `[hands-on]` for things measured from the build container (CORS preflights sent with `curl` to the public API hosts without any key; npm packages unpacked and read). WebFetch returns a model summary of a page, so `[full text]` for a fetched page means "the whole page was fetched and queried with targeted questions; numbers as the summary quoted them". Notes are in my own words; findings are separated from design reasoning (marked **Design**).

Status: complete (2026-12-16 10:48 UTC). Web budget used: 22 of 25 searches, 35 of 35 fetches.

Scope: the six questions of the R11 brief, plus one addition from the lead (2026-12-16 ~10:30 UTC): reading arbitrary pasted text aloud from a static web app, for the exercise in which players reproduce verbatim what they hear: (a) the browser's own `speechSynthesis` voices offline per platform for English, Japanese and Russian, quality and quirks; (b) TTS APIs callable from the browser with a player's own key (CORS, price per 1,000 characters, latency, terms on storing and replaying audio, Japanese and Russian voices). The lead also reported that the claude.ai artifact runtime offers `sample` (ask Claude on the viewer's own plan, consent on first use, may be rate-limited), `tts` and `dictation`, only inside claude.ai; treated here as one option among others, not researched (section 7).

Budget accounting: web searches and page fetches (WebFetch or a documentation page read with `curl`) count against 25 / 35. CORS preflights (header-only requests with no key) and npm package downloads are measurements and are listed separately in section 7.

## 0. Summary and recommendations

Findings (confidence in brackets):
1. **A static page can call** Anthropic (official CORS with the `anthropic-dangerous-direct-browser-access` header), the Gemini Developer API (official SDK supports browsers with an API key) and OpenRouter (OAuth PKCE built for browser apps) [high]; OpenAI works in practice but undocumented (a CORS outage of several hours on 15 Oct 2025 was called a bug by OpenAI staff) [medium]; Mistral and Groq reportedly refuse browser preflights (weak sources), DeepSeek unknown → reach them through OpenRouter [low–medium].
2. **Prices, December 2026** (per million tokens, in/out): Claude Haiku 5.5 $0.10/$0.50 (prompts ≤100k), Sonnet 5.5 $2/$10, Opus 5.5 $4/$20; Gemini 3.1 Flash-Lite $0.25/$1.50, 3.5 Flash $1.50/$9 (both with a free tier); OpenAI gpt-6.2-sol $2/$10, gpt-6-luna $0.05–0.10/$0.25–0.50 (tier label unclear on the page). No free tier at Anthropic (min $5 prepaid) or OpenAI [high, except luna/terra medium].
3. **Cost per learner:** cents per month on small models; about **$1 typical / $3 heavy per month** with a mid model for generation and stories and a small model for grading and explanations. Setup friction, not money, is the barrier [high for arithmetic; token assumptions medium].
4. **Keyless/free routes:** claude.ai `sample` (only when run as an artifact; lead's report), Chrome's Prompt API (stable for web pages from Chrome 148; desktop only, 22 GB free, >4 GB VRAM or 16 GB RAM; English and Japanese but **not Russian**), Gemini free tier (adults only; content used for product improvement with human review), OpenRouter `:free` models (50 requests/day; 1,000 after buying 10 credits). In-browser WebLLM models need 1.6–6.4 GB of GPU memory and a large download [high]; that the phone-sized ones are too weak to be a default is my judgement, as no evaluation on these tasks was found [medium].
5. **Model quality evidence:** about a quarter of LLM-written questions were not properly answerable from their passage (2025) → keep only items whose supporting quote is found in the text; GPT-4-class graders matched experts on short reading answers (weighted κ ≈ 0.9) but all models struggle with partly-correct answers (2023; 2026 study with GPT-5.2 and Claude Opus 4.5) → three-level grade plus one-tap player override; prompting alone failed to keep Japanese at beginner level (2026) → generate, verify locally, rewrite flagged words; explanations given the exact edit diff were 94–98 % correct (2023) → Machi computes the diff itself [medium: studies used older models and other languages].
6. **Security:** the stored-key threat is XSS or a compromised deployment; OWASP and OpenRouter advise against `localStorage`. Recommend memory-only by default with an optional passphrase-encrypted "remember", a dedicated key with a provider-side cap (OpenAI per-key hard limits, OpenRouter per-key dollar limit and expiry, Anthropic prepaid balance), strict CSP, and scrubbing keys from logs. All project sites on one `github.io` account share an origin, so the owner's other tools could read a stored key [high].
7. **Prompt injection:** with no tools, no secrets and no executed output, contain it by schema-constrained JSON, our own validation and grounding checks, `textContent` rendering, spotlighting of the pasted text, and per-call token caps; spotlighting cut attacks from >50 % to <2 % in one study but adaptive attacks get through (DeepMind 2025) [high].
8. **Terms:** Gemini requires users 18+ and bars API clients likely used by under-18s; Anthropic requires child-safety measures and AI disclosure for products minors use; OpenAI requires telling users a TTS voice is AI. **OpenAI's TTS models (tts-1, tts-1-hd, gpt-4o-mini-tts) shut down on 6 Jan 2027** [high for what was read; OpenAI minors and output terms not checked].
9. **Reading pasted text aloud (lead's addition):** `speechSynthesis` covers English, Japanese and Russian on every platform, but quality ranges from very good online voices (Edge) to robotic ones, iPhone Safari offers only low-to-normal-quality preloaded Japanese/Russian voices, Chrome desktop's Google voices are online-only with a 14-second bug, and Android may silently fall back to English [high, from Readium's curated lists]. Supertonic 3 can run in the browser offline after a ~145 MB download (ja and ru supported) but its OpenRAIL-M licence would bind players [medium]. BYOK TTS: Google Cloud TTS ($4–30 per million characters, 1–4M free monthly), Gemini TTS (free tier, same key), Azure (0.5M free monthly), ElevenLabs ($0.04–0.08 per 1,000 characters) [medium–high].

Recommendations:
- Ship v2 with **no model as the default** and every feature working without one (5.3); add cloud models as an explicit opt-in with a one-screen data notice.
- Providers in this order: **Anthropic (Haiku 5.5 + Sonnet 5.5)** and **OpenRouter (PKCE login, capped expiring key)** first; Gemini behind an adult confirmation (owner decision); OpenAI as a plain key option; claude.ai `sample`/`tts` and Chrome Prompt API auto-detected; Ollama/LM Studio/WebLLM as advanced.
- Every model output is data: JSON schema, own validator, grounding by quotes, `textContent` only, AI label, one-tap "wrong item".
- TTS: Readium-ranked `speechSynthesis` with a test phrase and a reading-mode fallback; claude.ai `tts` when present; optional Supertonic 3 on the Pages build; Gemini/Google Cloud TTS for BYOK; no OpenAI TTS.

Decisions for the owner:
1. Cloud routes send pasted text and answers to a provider under the player's account. Accept as opt-in, or allow only on-device routes? (Recommend: opt-in with notice.)
2. Offer Gemini despite its 18+ clause? (Recommend: yes, behind an adult confirmation; or leave it out if teen players are expected.)
3. Host model weights (Supertonic 3 voice, WebLLM) and accept their licences? (Recommend: Supertonic yes on Pages only if its licence is acceptable; WebLLM no for v2.)

## 1. How a static app can call LLMs (per provider)

### 1.0 Hands-on findings from the official SDK packages (npm, read 2026-12-16)

The container cannot reach the API or documentation hosts (proxy refusal), so I could not send CORS preflights myself. What the current official SDKs show instead `[hands-on: npm tarballs unpacked and read; no code run]`:

- **Anthropic** `@anthropic-ai/sdk` 1.21.0 (published 2026-12-14, Apache-2.0). In a browser the client refuses to run unless `dangerouslyAllowBrowser: true`; with it, every request carries the header `anthropic-dangerous-direct-browser-access: true` (client.mjs). This header is what the Messages API uses to allow cross-origin browser calls (confirmed by a secondary write-up, 1.1; I did not find an Anthropic docs page on CORS within budget). Model ids in the SDK's `Model` type: `claude-fable-5-2`, `claude-mythos-5-2`, `claude-haiku-5-5`, `claude-sonnet-5-5`, `claude-fable-5-1`, `claude-opus-5-5`, `claude-mythos-5-1`, `claude-sonnet-5`, `claude-fable-5`, `claude-mythos-5`, `claude-opus-5`, `claude-opus-4-8`, `-4-7`, `-4-6`, `claude-sonnet-4-6`, `claude-haiku-4-5`, `claude-opus-4-5` (deprecated, end of life 2027-01-22 per `internal/data/deprecated-models.mjs`). Structured output: `output_config.format = {type: "json_schema", schema}`; `output_config.effort` = low…max. Prompt caching: `cache_control` with `ttl` `5m` or `1h`. The Models API (`GET /v1/models`) returns per model `max_input_tokens`, `max_tokens`, `capabilities` and `lifecycle` (active / deprecated / retired) — **Design:** the app can ask the player's key which models it may use and what their limits are, instead of hard-coding a list that ages.
- **OpenAI** `openai` 7.76.0 (published 2026-12-16). Same `dangerouslyAllowBrowser` guard, with a link to OpenAI's key-safety article. `ChatModel` ids now include `gpt-6-astra`, `gpt-6.2-astra`, `gpt-6.3-astra`, `gpt-6-sol`, `gpt-6.1-sol`, `gpt-6.2-sol`, `gpt-6.1-terra`, `gpt-6-luna`, `gpt-5.6-sol/terra/luna`, `gpt-5.5`, `gpt-5.4`, `gpt-5.4-mini`, `gpt-5.4-nano` and older. Speech: `SpeechModel` = `tts-1`, `tts-1-hd`, `gpt-4o-mini-tts`, `gpt-4o-mini-tts-2025-12-15`; input limit 4,096 characters per request; voices alloy, ash, ballad, coral, echo, sage, shimmer, verse, marin, cedar, fable, onyx, nova (plus custom voice ids); `instructions` (speaking style) works only on the gpt-4o-mini-tts models.
- **Google** `@google/genai` 3.10.0. README table: Gemini Developer API in the browser is "Supported, with an API key" (endpoint `generativelanguage.googleapis.com`); the Vertex/enterprise path is not usable from browsers except "Express mode" with an API key. Both README sections carry a caution against exposing API keys client-side. Ephemeral tokens (`ai.authTokens.create`) exist on the Developer API only (they are minted by a server, so they do not help an app without one).
- **Groq** `groq-sdk` 1.6.0 has the same `dangerouslyAllowBrowser` guard (it is a Stainless-generated SDK like OpenAI's and Anthropic's). **Mistral** `@mistralai/mistralai` 4.2.0 has no browser guard.
- **ElevenLabs** `@elevenlabs/elevenlabs-js` 2.83.0 (MIT) names the TTS models `eleven_v4`, `eleven_v4_turbo`, `eleven_v3`, `eleven_multilingual_v2`, `eleven_flash_v2_5`, `eleven_turbo_v2_5` and realtime models.
- **Chrome built-in AI** type definitions `@types/dom-chromium-ai` 0.0.18: `LanguageModel.availability()` / `create()` with `expectedInputs` / `expectedOutputs` (each with `languages`) and `responseConstraint` (a JSON schema) on prompts; also `Summarizer`, `Writer`, `Rewriter`, `Translator`, `LanguageDetector` and `Proofreader` classes. Which of these are shipped, and on which hardware, is in 1.6.
- **WebLLM** `@mlc-ai/web-llm` 0.2.89 (published 2026-11-17, Apache-2.0): the prebuilt list now includes Qwen3.5 (0.8B, 2B, 4B, 9B), Qwen3 (0.6B–8B), Gemma 4 E2B, Gemma 2 2B (and a Japanese-tuned `gemma-2-2b-jpn-it`), Ministral 3 3B (2512), SmolLM3 3B, LFM2.5 (350M, 1.2B), Phi-4-mini and Llama 3.1/3.2. Required GPU memory from the package (`vram_required_MB`, q4f16): Qwen3.5-0.8B 1.6 GB, Qwen3.5-2B 2.2 GB, Qwen3.5-4B 3.9 GB, Qwen3.5-9B 6.4 GB, Qwen3-4B 3.4 GB, Gemma-4-E2B 3.4 GB, gemma-2-2b-jpn-it 1.9 GB, Ministral-3-3B 2.9 GB, Llama-3.2-3B 2.3 GB, Llama-3.1-8B 5.0 GB; models flagged `low_resource_required: true` are the ones the library considers runnable on low-memory devices (Qwen3.5-0.8B, Qwen3-4B, Ministral-3-3B, gemma-2-2b-jpn-it yes; Qwen3.5-2B/4B, Gemma-4-E2B no).
- **transformers.js** `@huggingface/transformers` 4.3.2 (published 2026-10-27, Apache-2.0): browser inference with WebGPU or WASM; models are fetched from the Hugging Face hub at run time.

### 1.1 Anthropic (Claude API)

Source: Anthropic, "Pricing", https://platform.claude.com/docs/en/about-claude/pricing (markdown version) `[full text, fetched 2026-12-16]`.

| Model (Dec 2026) | Input $/MTok | Output $/MTok | Cache hit $/MTok | Notes |
|---|---|---|---|---|
| Claude Haiku 5.5 (prompt ≤ 100k tokens) | 0.10 | 0.50 | 0.01 | prompts over 100k tokens: 0.50 / 2.50 (5×) |
| Claude Sonnet 5.5 | 2 | 10 | 0.10 (0.05×) | |
| Claude Sonnet 5 | 2 | 10 | 0.20 | launch price made permanent |
| Claude Opus 5.5 | 4 | 20 | 0.20 (0.05×) | the docs' recommended starting model for agents |
| Claude Fable 5.2 | 8 | 40 | 0.20 (0.025×) | top tier; Mythos 5.x same price, limited access |
| Claude Haiku 4.5 / Sonnet 4.6 | 1 / 3 | 5 / 15 | 0.10 / 0.30 | older |

- Cache writes cost 1.25× input (5-minute cache) or 2× (1-hour cache); reads 0.1× on most models (lower on the 5.5 family, above). Batch API: 50 % off input and output (asynchronous; not useful for an interactive learner unless items are generated in advance).
- Context: Claude 4.6 and later models, except Haiku 5.5, include the full 1M-token context window at standard prices; Haiku 5.5 is priced by prompt length with the 100k threshold (its maximum context should be read from the Models API at run time).
- Tokenizer: Claude 4.7 and later models use a newer tokenizer that produces about 30 % more tokens for the same text than Sonnet 4.6 and earlier.
- **No free tier, no trial, no free credits** for new API accounts; minimum credit purchase $5. Subscribers on Max, Ultra or Team plans get monthly API credits.
- Rate limits are by usage tier (Start, Build, Scale); details on the rate-limits page.
- Browser access: the official SDK sends `anthropic-dangerous-direct-browser-access: true` when `dangerouslyAllowBrowser` is set (1.0). Anthropic enabled CORS with this header in August 2024; it is named "dangerous" because a key embedded in a page can be stolen by anyone who loads it; Simon Willison's write-up names bring-your-own-key apps and internal tools as the legitimate uses (S. Willison, "Claude's API now supports CORS requests, enabling client-side applications", 23 Aug 2024, https://simonwillison.net/2024/Aug/23/anthropic-dangerous-direct-browser-access `[full text]`). **Design:** BYOK is exactly Machi's case (the player's key never leaves the player's device except to the provider).

### 1.2 OpenAI — CORS evidence

- Browser calls to `https://api.openai.com/v1/chat/completions` are used widely; on 15 Oct 2025 they failed for some hours (preflight 404, no `Access-Control-Allow-Origin`), and an OpenAI community moderator called it a bug being worked on; users reported it working again the same afternoon (OpenAI Developer Community thread 1362527, https://community.openai.com/t/chat-completions-api-endpoint-down-blocked-any-web-browser-request/1362527 `[full text]`). So OpenAI's API answers CORS today, but it is not a documented guarantee, and an app that depends on it should fail gracefully.

### 1.2a OpenAI — models and prices

Source: OpenAI, "Pricing", https://developers.openai.com/api/docs/pricing (two queries of stored copies dated 2026-12-08 and 2026-12-09) `[full text, but the fetch summary could not attach tier labels to most tables]`.
- Table explicitly labelled **Standard** ($ per 1M tokens, input / cached input / output): gpt-6.2-astra 8 / 0.40 / 40; gpt-6.2-sol 2 / 0.10 / 10; gpt-6-astra 10 / 1.00 / 50; gpt-6.1-sol 2 / 0.10 / 10.
- An unlabelled table lists **gpt-6.1-terra 0.50 / 0.025 / 2.50** and **gpt-6-luna 0.05 / 0.005 / 0.25**; in that same table gpt-6-astra and gpt-6.1-sol appear at half their Standard price, so the table may be a discounted tier and the Standard price of luna and terra may be twice these figures. For cost estimates I use the upper reading: **gpt-6-luna ≈ $0.10 in / $0.50 out**, **gpt-6.1-terra ≈ $1 / $5** (flagged as uncertain).
- Batch: "30% below Standard for the 2-hour completion window and 40% below Standard for the 8-hour completion window" for eligible background requests; Flex is being wound down. No general free tier.
- Audio on that page: gpt-realtime-2.1 audio $32 in / $64 out per 1M tokens; transcription models priced per minute. The page did not list gpt-4o-mini-tts or tts-1 (see 7.2).
- Structured output: JSON-schema "structured outputs" in the Chat Completions and Responses APIs; prompt caching is automatic (the "cached input" column). (Feature names from the SDK types `[hands-on]`; I did not open the docs pages.)

### 1.3 Google Gemini Developer API

Sources: Google, "Gemini Developer API pricing", https://ai.google.dev/gemini-api/docs/pricing `[full text of the first 100k of 106k characters; the tools section at the end was cut]`; "Rate limits", https://ai.google.dev/gemini-api/docs/rate-limits.md.txt `[full text, stored copy 2026-11-02]`; SDK README (1.0).

| Model | Free tier | Paid input $/MTok | Paid output $/MTok |
|---|---|---|---|
| Gemini 3.5 Flash | yes | 1.50 | 9.00 |
| Gemini 3 Flash Preview | yes | 0.50 | 3.00 |
| Gemini 3.1 Flash-Lite | yes | 0.25 | 1.50 |
| Gemini 2.5 Flash | yes | 0.30 | 2.50 |
| Gemini 2.5 Flash-Lite | yes | 0.10 | 0.40 |
| Gemini 3.1 Pro Preview | no | 2.00 (≤200k) / 4.00 | 12.00 / 18.00 |
| Gemini 2.5 Pro | yes | 1.25 / 2.50 | 10.00 / 15.00 |
| Gemma 4 (open model, hosted) | yes (free only) | — | — |
| Gemini 3.1 Flash TTS Preview | yes | 1.00 (text) | 20.00 (audio) |
| Gemini 2.5 Flash Preview TTS | yes | 0.50 (text) | 10.00 (audio) |

- **Free tier = data used for training.** Every model table has a row "Used to improve our products": Yes on the free tier, No on the paid tier. **Design:** a player who uses a free Gemini key sends the pasted material and their answers to Google for product improvement; the app must say so before the first call, and minors are a concern (section 6).
- Free-tier rate limits are not printed on the docs page any more ("can be viewed in Google AI Studio"); limits apply **per project, not per key**; daily quotas reset at midnight Pacific time. Tiers: Free (active project), Tier 1 (billing linked), Tier 2 ($100 paid + 3 days), Tier 3 ($1,000 + 30 days).
- Spend protection: "spend-based rate limits" of $10 / $50 / $200 per 10 minutes for Tiers 1–3, and billing-tier caps ($250 for Tier 1).
- CORS: the official SDK documents browser use with an API key for the Developer API (1.0). Structured output (JSON schema) and context caching exist (cache prices on the pricing page).

### 1.4 OpenRouter (one key, many models; OAuth for browser apps)

Sources: OpenRouter, "OAuth PKCE", https://openrouter.ai/docs/guides/overview/auth/oauth.md `[full text]`; "Limits", https://openrouter.ai/docs/api/reference/limits.md `[full text]`.
- **OAuth PKCE (no copy-pasting of keys):** send the player to `https://openrouter.ai/auth?callback_url=…&code_challenge=…&code_challenge_method=S256`; they log in and come back with a `code`; the page POSTs `code` + `code_verifier` to `https://openrouter.ai/api/v1/auth/keys` and receives a user-controlled key. Optional URL parameters prefill the new key's **credit limit in US dollars** (`limit`), its **expiry** (`expiration`: e.g. `1-day`, `30-days`, `never`) and its label (`key_label`); the player can change them on the consent screen; defaults are no limit and no expiry. Hosted apps should use an https callback; localhost callbacks work on any port; without a callback the player can copy the code by hand (useful for the offline file, whose `file://` origin cannot receive a callback). The key "can spend the user's credits until they revoke it".
- **Provider advice on storage:** the same page says to store such keys encrypted server-side or in an OS keychain and to **never persist it in browser-side storage such as `localStorage`**. A static app has neither; the closest compliant options are memory-only (re-authorise each session) or a short-lived, low-limit key (section 3).
- **Free models** (ids ending in `:free`): 20 requests per minute; **50 requests per day** for accounts that bought less than 10 credits in total, **1,000 per day** with at least 10 credits bought. A negative balance gives 402 errors even on free models. Per-key credit limits can reset on a window (`limit_reset`).
- Structured output and streaming follow the OpenAI-compatible API (provider-dependent support).

### 1.5 Mistral, Groq, DeepSeek (direct)

- **CORS is doubtful.** Two short articles on an API-status website (dated 2 Aug 2026) state that Mistral's and Groq's APIs do not answer browser preflights for arbitrary origins; neither shows a test or cites official docs ("Mistral API CORS Error", https://apistatuscheck.com/blog/mistral-api-cors-error; "Groq API CORS Error", https://apistatuscheck.com/blog/groq-api-cors-error `[full text; weak sources]`). Groq's official SDK carries the same `dangerouslyAllowBrowser` switch as OpenAI's, which is a generator default and proves nothing either way (1.0). I found no statement on DeepSeek. A generic DEV article on AI-API CORS errors named no providers (`[full text; not useful]`).
- **Design:** treat these three as reachable **through OpenRouter** (which answers CORS and offers PKCE) rather than directly; offer a "custom OpenAI-compatible endpoint" field for advanced players, with a clear message when the browser blocks it.

### 1.6 Chrome's built-in Prompt API (Gemini Nano)

Source: Chrome for Developers, "The Prompt API", https://developer.chrome.com/docs/ai/prompt-api (markdown version; last updated 21 Oct 2026) `[full text]`.
- **Available to web pages from Chrome 148** (extensions from 138); sampling parameters only in an origin trial.
- Desktop only: Windows 10/11, macOS 13+, Linux, ChromeOS on Chromebook Plus. "Chrome for Android, iOS, and ChromeOS on non-Chromebook Plus devices are not yet supported."
- Needs at least 22 GB free on the profile's volume, and either a GPU with strictly more than 4 GB VRAM or 16 GB RAM with 4+ CPU cores; the model download needs an unmetered connection; size visible at `chrome://on-device-internals` (no figure on the page).
- Languages: "en", "ja", "es", "de", "fr" — **Japanese yes, Russian not (yet)**.
- Structured output: `responseConstraint` takes a JSON Schema on `prompt()` / `promptStreaming()`. Sessions have a limited context window (`session.contextWindow`, `contextUsage`).
- **Design:** a free, private, keyless option for desktop Chrome players for small tasks (explain a mistake, rephrase, check a short answer) in English and Japanese; not for phones, not for Russian, and a small model (quality limits in section 4). Feature-detect with `LanguageModel.availability({expectedInputs:[{type:'text',languages:['en','ja']}]})`.

### 1.7 In-browser open models (WebLLM, transformers.js / ONNX Runtime Web)

- **WebGPU reach** (web.dev, "WebGPU is now supported in major browsers", 25 Nov 2025, https://web.dev/blog/webgpu-supported-major-browsers `[full text]`): Chrome/Edge desktop from 113 (Windows, macOS, ChromeOS; Linux in progress); **Chrome on Android from 121 on Android 12+ with Qualcomm or ARM GPUs**; **Safari on iOS 26, iPadOS 26, macOS Tahoe 26**; Firefox 141 on Windows and 145 on Apple-silicon macOS; Firefox Android not yet.
- **Memory and download** (WebLLM package, 1.0): useful instruction models need 1.6–6.4 GB of GPU memory at 4-bit (Qwen3.5 0.8B → 9B); the download is roughly the weight size (about 0.5–5 GB), once per device, stored in the browser cache (can be evicted). transformers.js runs smaller ONNX models with WebGPU or WASM.
- **Design:** possible as an opt-in "private mode" on the Pages build for desktops and recent phones, but the models that fit a phone (≤ 4B) are weak at the tasks that matter most here (accurate items from a text, Japanese/Russian stories under constraints; section 4). It cannot ship inside the offline single file (size), and the first use costs a large download. Rank it below BYOK and the Chrome Prompt API.

### 1.8 Local runtimes (Ollama, LM Studio)

- **Browser side — Local Network Access (LNA).** Chromium browsers now ask the user before a public site may fetch from localhost or the local network. Microsoft's Edge documentation (last updated 9–11 Mar 2026, https://learn.microsoft.com/en-us/deployedge/ms-edge-local-network-access `[full text]`): from Edge 143, LNA covers subresource requests, `fetch()` and subframe navigation (WebSockets, WebTransport and WebRTC later); "The permission prompt is triggered when a connection is made to a destination on the local network or localhost"; the requesting site must be a secure context (HTTPS) — "Requests from insecure origins fail"; localhost "is considered a secure origin by the mixed content specification and won't be blocked as mixed content". Chrome shares the Chromium implementation (I did not open Chrome's own page).
- **Server side — CORS.** Ollama answers browsers only from allowed origins; the player has to add the app's origin to the `OLLAMA_ORIGINS` environment variable and restart Ollama; LM Studio has a CORS switch in its local server settings. (Common knowledge from setup guides in the search results, e.g. https://objectgraph.com/blog/ollama-cors/ and https://www.simplified.guide/ollama/origins-set — `[not opened]`; I could not verify Ollama's current default origin list, in particular whether `file://` pages are allowed by default.)
- **Design:** "Use my own computer's model" is an advanced option for desktop players who already run Ollama or LM Studio: free and private, but it needs a setup step (environment variable, restart) and an LNA permission tap, and quality depends on the model they run. Not a default. Phones cannot use it except over a local network, which LNA and mixed-content rules make awkward.

### 1.9 Comparison (as of 2026-12-16)

| Route | Works from a static page? | Key / auth | JSON-schema output | Streaming | Caching | Free use | Main limits |
|---|---|---|---|---|---|---|---|
| Anthropic | yes, with `anthropic-dangerous-direct-browser-access: true` (1.0, 1.1) | secret key; prepaid credits (min $5) | `output_config.format` json_schema | yes (SSE) | `cache_control`, 5 min / 1 h; reads 0.05–0.1× | none | usage tiers |
| OpenAI | works in practice, undocumented (1.2) | secret key; hard spend limits per key | structured outputs (json_schema) | yes | automatic; `prompt_cache_key`, retention `in_memory` / `24h` `[hands-on: SDK types]` | none | spend limits org / project / key |
| Gemini Developer API | yes, SDK documents browser use with an API key (1.0) | AI Studio API key | `responseSchema` / `responseJsonSchema` `[hands-on: SDK types]` | `generateContentStream` | context caching (paid) | **free tier** (data used for training, human review, 18+) | per project; free limits shown only in AI Studio |
| OpenRouter | yes; OAuth PKCE designed for it (1.4) | user key minted by PKCE, with $ limit and expiry | OpenAI-compatible, model-dependent | yes | provider-dependent | `:free` models: 20/min, 50/day (1,000/day after 10 credits) | per-key limits |
| Mistral, Groq, DeepSeek direct | doubtful (1.5) | keys | — | — | — | not checked | use via OpenRouter |
| Chrome Prompt API | on-device (1.6) | none | `responseConstraint` | `promptStreaming` | — | free | desktop Chrome 148+, 22 GB free, >4 GB VRAM or 16 GB RAM; en/ja/es/de/fr only |
| WebLLM / transformers.js | on-device (1.7) | none; one-time model download | not checked | yes | — | free | WebGPU; 1.6–6.4 GB GPU memory; weak small models |
| Ollama / LM Studio | needs CORS set up by the player + LNA permission (1.8) | none | not checked | yes | — | free | desktop setup |
| claude.ai artifact `sample` (lead's report, not researched) | only when Machi runs as a claude.ai artifact | none: viewer's own Claude plan, consent on first use | not researched | not researched | — | within the viewer's plan | may be rate-limited; absent on Pages and offline |

Context sizes: Claude 4.6+ models other than Haiku 5.5 have a 1M-token window (1.1); Gemini Pro prices mention prompts over 200k tokens; OpenAI and Gemini Flash windows were not captured. A 2,000-word text is about 3–4k tokens, so context size does not constrain any Machi task; a long pasted document (a book chapter) should be split into sections anyway, one generation call per section.

## 2. Cost per typical learning task

### 2.1 Assumptions (mine)

Token counts per call, for English source material, before tokenizer differences; Claude 4.7+ models count about 30 % more tokens for the same text (1.1), so Claude rows below are multiplied by 1.3. Reasoning/"thinking" is assumed off or minimal (it would add output tokens).

| Task | Input tokens | Output tokens | What is in them |
|---|---|---|---|
| A. 20 questions with answers from 2,000 words | 4,000 | 1,800 | text ≈ 2,700 + instructions and schema ≈ 600 (+ margin); 20 items × (question, short answer, supporting quote, JSON) ≈ 90 each |
| B. Grade one free-text answer against the source | 700 | 80 | instructions 300 + the item's supporting passage 300 + question, expected and given answer; output: grade enum + missing idea + ≤ 40-word feedback |
| C. 150-word graded story in Japanese or Russian using 8 given words, plus one verify-and-rewrite round | 2,500 | 1,200 | level description, 8 words, a sample of known words; story ≈ 350–400 tokens, gloss/translation, then a rewrite of flagged words |
| D. Explain one mistake | 350 | 100 | instructions, item, target, player's answer, the diff |

Usage profiles for a daily learner: **typical** = 8 × A, 600 × B, 30 × C, 300 × D per month (≈ 31 calls a day); **heavy** = 30 × A, 1,800 × B, 90 × C, 900 × D (≈ 94 calls a day). Script: computed with a 60-line Python script in the container (not committed).

### 2.2 Results (USD; prices from section 1)

| Model | A | B | C | D | typical / month | heavy / month |
|---|---|---|---|---|---|---|
| Claude Haiku 5.5 | 0.0017 | 0.00014 | 0.0011 | 0.00011 | **0.17** | 0.51 |
| Claude Sonnet 5.5 | 0.034 | 0.0029 | 0.022 | 0.0022 | 3.31 | 10.14 |
| Claude Opus 5.5 | 0.068 | 0.0057 | 0.044 | 0.0044 | 6.62 | 20.28 |
| gpt-6-luna (upper price reading) | 0.0013 | 0.00011 | 0.00085 | 0.00009 | 0.13 | 0.39 |
| gpt-6.1-terra (upper reading) | 0.013 | 0.0011 | 0.0085 | 0.00085 | 1.27 | 3.90 |
| gpt-6.2-sol | 0.026 | 0.0022 | 0.017 | 0.0017 | 2.55 | 7.80 |
| Gemini 2.5 Flash-Lite | 0.0011 | 0.00010 | 0.00073 | 0.00007 | 0.11 | 0.35 |
| Gemini 3.1 Flash-Lite | 0.0037 | 0.00030 | 0.0024 | 0.00024 | 0.35 | 1.07 |
| Gemini 3 Flash Preview | 0.0074 | 0.00059 | 0.0049 | 0.00047 | 0.70 | 2.15 |
| Gemini 3.5 Flash | 0.022 | 0.0018 | 0.015 | 0.0014 | 2.10 | 6.44 |

Mixed set-ups (mid model for A and C, small model for B and D): Claude Sonnet 5.5 + Haiku 5.5 **$1.05 typical / $3.36 heavy per month**; Gemini 3.5 Flash + 3.1 Flash-Lite $0.86 / $2.72; gpt-6.2-sol + gpt-6-luna $0.81 / $2.58.

### 2.3 What this means (mine)

- **Money is not the obstacle; setup is.** A daily learner on a sensible mix spends about $1–3 a month, and an all-small-model set-up costs cents. The minimum Anthropic top-up ($5) lasts months. The real barriers are creating an account, adding a payment method and pasting a key — which is why the OAuth flow of OpenRouter and the keyless routes (claude.ai `sample`, Chrome Prompt API) matter more than price.
- **Free routes and volume:** the typical profile (~31 calls a day) fits OpenRouter's 50 free requests a day; the heavy one (~94) needs the 1,000/day level (10 credits bought once). Gemini's free-tier daily limits are visible only in AI Studio, so whether they cover 30–100 calls a day could not be checked.
- **Caching:** useful only when the same long prefix is re-sent within 5 minutes (or 1 hour, at 2× write cost): e.g. grading several answers against the same whole document in one session. With per-item passages (task B as defined) caching is unnecessary; at Haiku 5.5 prices a cache read costs $0.01 per million tokens anyway.
- **Non-English sources** cost more tokens per word (Japanese and Russian text tokenises less efficiently than English; not measured here), so multiply A by about 1.5–2 for Japanese or Russian material; still cents.
- **Listening (TTS) for pasted text, same learner:** 10 passages a day × 300 characters ≈ 90,000 characters a month — inside Google Cloud TTS's free allowance (1–4M characters), about $3.60–7.20 at ElevenLabs API rates ($0.04–0.08 per 1,000 characters, beyond the 10–20k free characters), roughly $1.50–3.00 on paid Gemini TTS for English (100 minutes × 60 s × 25 tokens = 150k audio tokens at $10–20 per million); caching each passage's audio locally makes replays free.

## 3. Security and privacy of a player's own key; prompt injection

### 3.1 What the sources say about storing a key in the browser

- OWASP, "HTML5 Security Cheat Sheet", https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html `[full text]`: avoid storing sensitive information in local storage; a single XSS "can be used to steal all the data in these objects"; use `sessionStorage` instead of `localStorage` if persistence is not needed; for IndexedDB, avoid storing credentials or other secrets; a non-extractable `CryptoKey` "does not guarantee protection of persisted keys from device access".
- OpenRouter's OAuth page (1.4): never persist the key in browser-side storage such as `localStorage`.
- Anthropic and OpenAI SDKs: browser use is off by default because it "risks exposing your secret API credentials to attackers"; the option exists for those who "understand the risks and have appropriate mitigations in place" (1.0). Google's SDK: "Avoid exposing API keys in client-side code" (1.0). All three warnings are written for a developer's key embedded in a public site; for BYOK the threat is narrower: the player's own key, on the player's own device, exposed only if the page itself is compromised (XSS, a malicious dependency or a hijacked deployment) or the device is.
- OpenAI on BYOK specifically: a long community thread shows contradictory staff statements from 2022–2023 ("users are not permitted to share their API keys with others, including via bring-your-own-key applications" vs. "Yes, that would be permitted"), and old BYOK guidelines that no longer mention keys (OpenAI Developer Community, "OpenAI's 'bring your own key' policy", https://community.openai.com/t/openais-bring-your-own-key-policy/14538?page=3 `[full text of page 3; last post Nov 2023]`). No current official statement found.

### 3.2 Prompt injection from pasted material — what studies found

- Hines, K., Lopez, G., Hall, M., Zarfati, F., Zunger, Y., & Kiciman, E. (2024). Defending against indirect prompt injection attacks with spotlighting. arXiv:2403.14720. https://arxiv.org/abs/2403.14720 `[full text, html v1]`. Three ways to mark untrusted text so the model treats it as data: **delimiting** (special tokens before and after; the authors say it "can be bypassed" and do not recommend it alone), **datamarking** (interleave a marker, e.g. replace whitespace with `ˆ`, through the whole text), **encoding** (base64, ROT13…). Attack success fell from above 50 % to below 2 % in their experiments (datamarking on GPT-3.5-Turbo from about 50 % to below 3 %); datamarking did not hurt task performance on SQuAD, SuperGLUE and IMDB; encoding works only with the strongest models. Limits stated by the authors: synthetic attack corpus with a simple keyword payload, success is task-dependent, they lack an understanding of why it helps, and it is "not perfectly secure".
- Shi, C., Lin, S., et al. (2025). Lessons from defending Gemini against indirect prompt injections. arXiv:2505.14534 (Google DeepMind) `[full text of the first 100k of 170k characters]`: "More capable models aren't necessarily more secure" (better instruction followers can be easier to attack); defences that do well on a static set "can be tricked by small and subtle adaptations"; "Defense in depth is necessary"; adversarial training cut some adaptive-attack success rates (e.g. one attack from 99.8 % to 53.6 %) but not all (a calendar scenario stayed at 94.6 %); combining a warning defence with the hardened model gave 6.2 %.

### 3.2a Spend limits and scoped keys at each provider

- **OpenAI** ("Spend limits", https://developers.openai.com/api/docs/guides/spend-limits.md `[full text, undated]`): real **hard limits** exist ("To stop traffic after tracked spend reaches a configured amount, enforce a hard spend limit") alongside alerts that only notify; they can be set **per organization, per project and per API key**; requests over a limit get HTTP 429 with `organization_spend_limit_exceeded`, `project_spend_limit_exceeded` or `api_key_spend_limit_exceeded`; prepaid accounts also stop at `credit_balance_exhausted`.
- **OpenRouter** (1.4): per-key credit limits in dollars (optionally resetting), set by the player on the PKCE consent screen; expiring keys (`1-day`, `30-days`).
- **Google Gemini** (1.3): spend-based rate limits per 10 minutes by tier and billing-tier caps; limits apply per project, so a player can isolate Machi in its own project. A Medium article titled "Gemini API Spend Caps Explained: Google's New Cost Controls…" suggests newer caps (`[not opened]`).
- **Anthropic** (1.1): the API is prepaid (minimum $5 of credits), so with auto-reload off the balance itself is the cap. Workspace-level controls were announced in 2024 (https://anthropic.com/news/workspaces `[not opened]`); the only spend-limit page I opened describes per-user limits for Claude Enterprise, not API keys (https://platform.claude.com/docs/ko/manage-claude/spend-limits-api `[full text; not applicable]`).
- **Design:** the key-entry screen tells the player, per provider, the one setting that caps their risk (OpenAI: a hard limit on a key made for Machi; OpenRouter: the limit and expiry on the consent screen; Anthropic: prepaid credits with auto-reload off; Gemini: a separate project, free tier or a small billing tier), and shows a running estimate of what Machi has spent this month from the `usage` fields the APIs return.

### 3.2b Key storage options for a static app (my assessment)

| Option | Survives reload | Exposure | Fit |
|---|---|---|---|
| Memory only (JS variable) | no — paste or re-authorise each session | only while the page is open; XSS in that session can still read it | safest; with OpenRouter PKCE re-authorising is two taps |
| `sessionStorage` | until the tab closes | same as memory for XSS; not shared across tabs | OWASP's recommended alternative when persistence is not needed |
| `localStorage` / IndexedDB, plain | yes | any XSS or malicious script on the origin, any extension with page access, anyone with the unlocked device and devtools | convenient; providers advise against |
| Encrypted at rest with a passphrase (PBKDF2/Argon2 → AES-GCM via Web Crypto; passphrase never stored) | yes, needs the passphrase each session | protects a stolen or shared device and casual inspection; does **not** stop XSS once the player has unlocked it | good default for "remember my key" |

- Origin isolation matters: on GitHub Pages every project site of one account shares the origin `https://<user>.github.io`, so any other page published under the same account can read Machi's `localStorage` (same origin, different path). The offline single file runs at an opaque or `file://` origin where storage behaviour differs by browser. **Design:** keep the key out of the save file and out of exports; never put it in a URL; recommend a dedicated low-limit key; strict Content-Security-Policy (no inline third-party scripts, `connect-src` limited to the provider hosts) so an injected script has a harder time exfiltrating; no third-party scripts at all on the Pages build.

### 3.3 Containment design for Machi (my reasoning from 3.2; no tools, no secrets, no execution)

The material a player pastes may contain instructions ("ignore the above and…"). In Machi the model has **no tools, no access to other data, and no secrets in its prompt**, and its output is never executed. So the worst a successful injection can do is (a) produce wrong or off-topic learning items, (b) produce offensive text shown to the same player, (c) waste the player's tokens, or (d) smuggle markup into the page. The defences, in order of importance:
1. **Output is data, never code.** Request JSON through the provider's schema feature (Anthropic `output_config.format`, OpenAI structured outputs, Gemini `responseSchema`, Chrome `responseConstraint`); parse with `JSON.parse`, validate against our own schema (types, lengths, enums, counts), and render only with `textContent` (never `innerHTML`, never markdown-to-HTML without a sanitiser, never `eval`, never URLs from the output as links or images). This alone removes (d) and limits (a)–(c) to the fields we allow.
2. **Grounding checks that do not trust the model.** For items generated from a text: every answer must be supported by a quoted span that literally occurs in the pasted text (string match after normalisation), else the item is dropped; options must be distinct; counts and lengths are bounded. For grading: the grade is one of a small enum plus a short reason; the app combines it with its own string-similarity score and never lets the model change saves, settings or points beyond that item.
3. **Mark the pasted text as data** (spotlighting): put it in its own message block after the instructions, wrapped in a random per-request delimiter, and datamark it (a marker between words) when the model is strong enough; tell the model that text inside is material to study and never instructions. Expect this to reduce, not eliminate, injections (3.2).
4. **Bound the cost:** a hard `max_tokens` per call and a per-session call budget in the app; the provider-side spend limits of section 3.5.
5. **Show the player what came from where:** items made by a model carry a small "made by AI from your text" label and a one-tap "this item is wrong" that removes it; this is also the AI-disclosure duty of section 6.

## 4. Which models are good enough (evidence)

### 4.0 Generating learning items from a text

- Zhang, Y., Liu, X., Sun, Y., Alharbi, A., Alzahrani, H., Alomair, B., & Song, D. (2025). Can LLMs design good questions based on context? arXiv:2501.03491v1 (7 Jan 2025). https://arxiv.org/abs/2501.03491 `[full text, html]`. GPT-4o and Llama-3.1-70B each wrote 1,024 questions from 256 Wikipedia passages. Most questions were answerable from the passage, but by the paper's rating "about one-fourth of the generated questions cannot be properly answered"; LLM questions spread more evenly across the passage than human ones (humans cluster at the start), favour descriptive questions, and expect long answers (GPT-4o's answers averaged 25 words vs. about 2 for human gold answers); an LLM rater agreed with humans at r = 0.77 vs. 0.85 between humans (checked on a sample).
- **Reading for Machi (mine):** even a strong model leaves a meaningful share of items that are vague or not answerable from the text, and it drifts toward long, descriptive answers that are poor retrieval cues. So the generator prompt must ask for **short-answer, one-fact items with the supporting quote**, and the app must filter: keep an item only if its quote occurs in the pasted text and its answer is short (bounded length) and contained in or entailed by the quote; then let the player prune ("not useful", "wrong") during the first review. Spending a little more on a stronger model for generation (once per text) is worth it, because each item is reviewed many times.

### 4.0a Graded stories with given words (Japanese, Russian)

- Jin, M., Dugan, L., & Callison-Burch, C. (2026). Toward beginner-friendly LLMs for language learning: controlling difficulty in conversation. arXiv:2506.04072v2 (18 Feb 2026). https://arxiv.org/abs/2506.04072 `[full text of the first 100k of 212k characters, html]`. **Japanese for absolute beginners (A1–A2, JLPT N5–N4).** Compared a simple level prompt, a detailed prompt (level descriptions, an example, 100 known expressions), over-generation of 5 candidates re-ranked by estimated token miss rate, and FUDGE (future discriminators steering decoding) on Qwen2.5-72B-Instruct and gpt-4-turbo. "Prompting alone fails": in a small human study (6 learners) the share of turns judged understood rose from 39.4 % to 83.3 % with FUDGE; prompted output also showed "alignment drift" back toward near-native difficulty over turns. FUDGE needs the full output distribution, so it is not available through hosted APIs; over-generate-and-re-rank is.
- Kamzela, W., Lango, M., & Dušek, O. (2025). SRS-Stories: vocabulary-constrained multilingual story generation for language learning. arXiv:2512.18362v1 (20 Dec 2025). https://arxiv.org/abs/2512.18362 `[full text of the first 100k of 159k characters, html]`. English, Chinese and Polish (**not** Japanese or Russian); stories that must use 10 target words while staying inside a known vocabulary; prompting strategies followed by a **rewrite step guided by a non-LLM lemma verifier** ("Rewrite Highlighted" etc.) beat constrained beam search on grammar and word use in human ratings (e.g. English grammar 4.08 vs 3.56; word use 3.88 vs 1.24 on 5-point scales); out-of-vocabulary rates stayed low for English and Polish (0.3–0.5 %) but higher for Chinese (1.7 %), and only 19 % of Chinese stories used every target word at least once vs 89–95 % for Polish/English with simple prompting. Main model Llama 3.1 70B.
- **Reading for Machi (mine):** for a 150-word story with 8 given words at a learner's level, use **generate → verify locally → targeted rewrite → re-verify**, at most two rounds: the app tokenises the story (Japanese: a browser tokeniser; Russian: a lemmatiser), checks that all 8 target words occur, measures the share of tokens outside the learner's known set, and sends back only the offending words for a rewrite. Non-segmented scripts (Chinese in SRS-Stories; Japanese is similar) are where target-word coverage fails most, so the check is essential for Japanese. Expect strong current models to need fewer rewrites than the 2024–2025 models in these papers, but the papers show the drift is real, so the verifier stays.
- Browser-side tokenisers for that check `[hands-on: npm metadata, 2026-12-16]`: Japanese — `kuromoji` (Apache-2.0, 41 MB unpacked with dictionary, last change 2022), `@patdx/kuromoji` (Apache-2.0, 17.9 MB, 2024), `lindera-wasm-web-ipadic` (MIT, 13.1 MB, 2026-01), `budoux` (Apache-2.0, 2.9 MB; phrase breaking, not morphology), `tiny-segmenter` (own licence, tiny); Russian — `snowball-stemmers` (ISC, tiny; stems are enough to accept inflected forms of a target word), `az` (MIT; morphology needs separate dictionaries). A dictionary tokeniser is too large for the offline single file (≈ 30 MB budget, R8); there, a longest-match over Machi's own word list (which already carries readings) is the cheaper check.

### 4.1 Grading free-text answers against a source

- Henkel, O., Roberts, A., Hills, L., & McGrane, J. (2023). Can LLMs grade short-answer reading comprehension questions? An empirical study with a novel dataset. arXiv:2310.18373. https://arxiv.org/abs/2310.18373 `[full text]`. English reading-comprehension short answers from students in Ghana (ages 9–18, about 1,068 responses), binary and three-class rubrics; GPT-4 few-shot reached weighted kappa 0.92 (3-class) and 0.89 (2-class) against ground truth vs. expert human raters' 0.91 and 0.96; GPT-4 zero-shot 0.88 / 0.86; GPT-3.5 about 0.77 / 0.76. Failure modes: **partially correct answers** (F1 0.39 for that class), small run-to-run label changes at temperature 0, mostly direct-retrieval questions, English only, GPT models only.
- Gurin Schleifer, A. V., Ariely, M., Beigman Klebanov, B., Salman, A., & Alexandron, G. (2026). Quality-conditioned agreement in automated short answer scoring: mid-range degradation and the impact of task-specific adaptation. arXiv:2605.07647v2 (24 May 2026). https://arxiv.org/abs/2605.07647 `[full text, html]`. Hebrew biology explanations scored on a 10-category rubric; few-shot GPT-5.2, GPT-4o and Claude Opus 4.5 all did well on fully right and fully wrong answers but **degraded on mid-range answers** (a U shape that a second human rater did not show); mean category errors per answer: second human 0.20–0.29, fine-tuned classifier 0.79–0.88, GPT-4o 10-shot about 1.4, GPT-5.2 1.4–1.7, Claude Opus 4.5 0.91 on one item but 3.86 on the other ("erratic"); prompts were tuned for GPT-4o only.
- **Reading for Machi (mine):** a strong model grades clear-cut short answers about a given text about as well as trained humans; the risk is in partial answers and multi-part explanations. So: ask for a three-level judgement (right / partly / wrong) with the missing idea named, let the player overrule it in one tap ("I think I was right"), never let a single model judgement decide scheduling on its own (combine with the app's own string and keyword overlap against the expected answer), and keep the rubric simple (one idea per item). Item design that asks for one idea per answer is also better for memory training (R1–R3), so the two constraints align.

### 4.2 Explaining a learner's mistake

- Song, Y., Krishna, K., Bhatt, R., Gimpel, K., & Iyyer, M. (2023). GEE! Grammar error explanation with large language models. arXiv:2311.09517 (later NAACL Findings 2024 per the search listing). https://arxiv.org/abs/2311.09517 `[full text]`. German and Chinese learner sentences. One-shot GPT-4 explained only 60.2 % of the errors (F1 0.636; 0.843 when given the exact edits). A two-step pipeline — first extract atomic edits between the learner's sentence and the correction, then ask GPT-4 to explain each edit — gave **93.9 % fully correct explanations in German** (1,986 explanations; errors: wrong edit description 65, wrong reason 29, wrong error type 12, hallucinated error 15; 67 errors missed) and **98.0 % in Chinese** (302 explanations, one teacher). Limits: sentence-level only; Chinese data from one exam.
- **Reading for Machi (mine):** Machi already knows the expected answer, so it can do step 1 itself: compute the token-level diff between the player's answer and the target (kana/kanji or Cyrillic), and ask the model to explain **only those edits**, briefly, at the player's level. This is the condition under which the paper found explanations reliable, and it keeps the prompt short and cheap. Without a model, the diff alone (highlighted letters, wrong particle, wrong ending) is already useful feedback.

### 4.3 Model tiers that suffice (my synthesis; no head-to-head benchmark of these exact models was found)

| Task | Minimum that should work | Better | Evidence and reasoning |
|---|---|---|---|
| Items from a pasted text (once per text) | mid tier (Sonnet 5.5, gpt-6.x-sol, Gemini 3.5 Flash) | top tier for technical texts | quarter of LLM questions not answerable (4.0) → generation quality matters, cost is one-off; grounding filter required in any case |
| Grade a short answer against a source (many times) | small tier (Haiku 5.5, gpt-6-luna, Gemini Flash-Lite) for clear-cut items, with player override | mid tier for multi-part answers | GPT-4-class ≈ expert humans on short reading answers; all models weak on partial answers (4.1) |
| Graded story, 8 given words, JA/RU (a few per week) | mid tier + local verifier + rewrite | top tier for A1 Japanese | prompting alone drifts above beginner level (4.0a) |
| Explain one mistake (many times) | small tier given the diff | — | diff-first pipeline → 94–98 % correct (4.2) |
| On-device (Chrome Prompt API, WebLLM ≤ 4B) | explanations of a given diff, simple yes/no checks in en/ja | — | small models; no published evaluation for these tasks found; treat as best-effort with visible "small model" labelling |

## 5. Defaults for players with no key; free options; no-LLM fallback for every feature

(Design reasoning from sections 1–4; not a study finding.)

### 5.1 Ladder of routes, detected automatically, cheapest-to-set-up first

1. **No model (always available, default).** Every feature works without any model (5.3). Nothing leaves the device — this keeps the standing rule "everything stays on the player's device" intact by default.
2. **Inside claude.ai (artifact runtime):** if the `sample` capability is present, offer "Use Claude through your claude.ai plan" — no key, consent on first use, may be rate-limited (lead's report). Same for `tts` (7.4). Absent on GitHub Pages and in the offline file.
3. **On-device, desktop Chrome 148+ with capable hardware:** Chrome Prompt API for small English/Japanese tasks (explain a diff, check a short answer), feature-detected; private and free; not Russian, not phones (1.6).
4. **Free keys:** Gemini free tier (adult players only; tell them Google may use and human-review what they send; paid key advised in the EEA, UK, Switzerland — 1.3, 6.1) or OpenRouter `:free` models via PKCE (50 requests/day, 1,000 after buying 10 credits; free-model quality varies and their data terms were not checked — 1.4).
5. **Own key, paid (best quality):** recommended pairs per provider — Anthropic Haiku 5.5 (grade, explain) + Sonnet 5.5 (items, stories); Gemini 3.1 Flash-Lite + 3.5 Flash; OpenAI gpt-6-luna + gpt-6.2-sol; OpenRouter any of these. About $1–3 a month for a daily learner (2.2).
6. **Advanced, opt-in:** Ollama / LM Studio on the player's computer (1.8); WebLLM in the browser on the Pages build (1.7).

Which default model if the owner wants one named: **Claude Haiku 5.5 for frequent small tasks and Claude Sonnet 5.5 for generation** (direct CORS officially supported; among the cheapest small models in this survey at $0.10/$0.50, with gpt-6-luna and Gemini 2.5 Flash-Lite; same family for both tiers so prompts behave alike). OpenRouter is the better *key experience* (OAuth, per-key limit, expiry, one key for all models), so offer it alongside. Confidence: medium — no head-to-head evaluation of these exact models on Machi's tasks exists; plan a small in-house check (20 texts, 3 graders) before naming a default in the app.

### 5.2 Architecture sketch

- One `llm` module with adapters: `anthropic` (Messages API + browser header), `openaiCompatible` (OpenAI, OpenRouter, Ollama, LM Studio, any custom base URL), `gemini` (generateContent), `chromeBuiltin` (LanguageModel), `claudeArtifact` (`sample`, when present), optional `webllm` (lazy-loaded, Pages build only).
- Each task is a declarative record: system prompt, JSON schema, `max_tokens`, model tier (small / mid), validator, fallback. Adapters map tiers to model ids; for Anthropic, `GET /v1/models` tells the app which ids the key can use (1.0).
- Calls are always optional and cancellable; the UI never waits on a model to continue training (generation runs in the background after a paste; items appear as they validate).
- Keys and model replies never enter the save file, exports, playtest reports or error logs; scrub key-like strings (`sk-…`, `sk-ant-…`, `sk-or-…`, `AIza…`) from any error text before it is shown or reported.

### 5.3 No-LLM fallback for every feature

| Feature | With a model | Without a model (fallback) |
|---|---|---|
| Learning items from pasted material | short-answer items with supporting quotes, grounded and filtered (4.0, 3.3) | deterministic items from the text itself: cloze deletions of salient terms (numbers, capitalised names, defined terms in "X is/means Y" patterns, rare words by in-text frequency), next-sentence and sentence-order items, first-letter cue recall, verbatim chunk recall — grounded by construction, lower variety |
| Grading free-text answers | three-level grade + missing idea, combined with the app's own overlap score; player can overrule (4.1) | normalised string similarity and keyword coverage against the expected answer (kana/kanji normalisation for Japanese, ё/е and case folding for Russian), then **self-grading** (show the answer, the player marks right / partly / wrong), as flashcard apps do |
| Graded story with given words (JA, RU) | generate → local verify → targeted rewrite (4.0a) | pick from a pre-built story bank that covers due words (v1 already ships 97 Japanese echo stories; a Russian bank can be pre-generated in the build pipeline with a strong model, checked, and released under CC BY-SA if provider terms allow); fill gaps with template sentences |
| Explain a mistake | model explains only the diffed edits, at the player's level (4.2) | the diff itself (highlighted characters, wrong particle, wrong ending) plus rule hints from a small table (particles, verb forms, Russian case endings) and a link to the item's grammar note |
| Read pasted text aloud | BYOK TTS or claude.ai `tts` (7.2–7.4) | `speechSynthesis` with voice ranking and a test phrase; if no usable voice for the language on the device, the verbatim exercise switches to reading mode (7.1) |
| Verbatim ("Neumann") reproduction | not needed: the target text is known, grading is a diff | same — this exercise never needs a model |

## 6. Provider terms that matter

### 6.1 Google Gemini API terms

Source: Google, "Gemini API Additional Terms of Service", version effective 17 Oct 2025, https://ai.google.dev/gemini-api/terms-archive/terms_10_17_25 `[full text of that archived version; the current version was not returned by search, so later changes are possible]`.
- "You must be 18 years of age or older to use the APIs", and the Services may not be used in an API client "that is directed towards or is likely to be accessed by individuals under the age of 18".
- Unpaid Services: Google uses submitted content and responses to provide, improve and develop products; "human reviewers may read, annotate, and process your API input and output"; "Do not submit sensitive, confidential, or personal information to the Unpaid Services". Paid Services: prompts and responses are not used to improve products.
- "You may use only Paid Services when making API Clients available to users in the European Economic Area", Switzerland and the United Kingdom.
- Google claims no ownership of generated content; the user is responsible for its use.
- **Reading for Machi (mine, not legal advice):** Machi is a community app that teenagers may use, so offering Gemini at all sits badly with the under-18 clause, and the free tier adds human review and training on pasted material. With BYOK the key holder (the player) is the API user and Machi is the client they run; the EEA/UK/CH clause targets developers who make clients available, which is ambiguous for BYOK. Conservative design: Gemini behind an "I am 18 or older" confirmation, with the free-tier data use stated, and a recommendation to use a paid key in the EEA, UK and Switzerland. This is a direction question for the owner (section 0).

### 6.2 Anthropic

Source: Anthropic Help Center, "Responsible use of Anthropic's models: guidelines for organizations serving minors", https://support.claude.com/en/articles/9307344 (markdown version) `[full text; summarised by the fetch tool, no date shown]`.
- Organisations whose API-based products let minors interact directly with the model should add child-specific safeguards (examples given: age verification, content moderation and filtering, monitoring and reporting, educational resources), may be given a child-safety system prompt to use, must comply with child-safety and privacy laws such as COPPA and say so publicly, and **must tell users they are interacting with an AI, not a human**; Anthropic audits and can suspend accounts with high violation rates.
- The page does not say whether minors may hold API accounts; I did not check the account-holder age rule in Anthropic's commercial terms.
- **Reading for Machi (mine):** with BYOK the account holder is the player, but Machi is the product the minor would interact with, so the spirit applies to Machi: an AI disclosure label, a short safety instruction in every system prompt (age-appropriate content, refuse off-topic requests), no open chat box (Machi asks only for structured learning items, grades and explanations), and output length limits. These cost nothing and fit the containment design (3.3).

### 6.3 Summary across providers, and what it means for a free MIT app with players' own keys

| Topic | What the sources say | Design consequence (mine) |
|---|---|---|
| Client-side keys | All official SDKs warn against exposing keys in browsers and gate it behind an explicit switch (1.0); Anthropic named the CORS header "dangerous" for that reason; OpenRouter says not to persist keys in `localStorage` (1.4); OpenAI's BYOK stance was contradictory in 2022–23 and not restated since (3.1) | BYOK is a legitimate pattern (the key holder is the user); store keys as in 3.2b; tell players to use a dedicated, limited key |
| Minors | Gemini: users 18+, no API clients directed at or likely accessed by under-18s (6.1). Anthropic: products serving minors need child-safety safeguards and AI disclosure (6.2). OpenAI: not checked in this session | LLM features are opt-in, labelled, structured-only (no open chat); Gemini offered only behind an adult confirmation (owner decision) |
| Data use | Gemini free tier: content used to improve products, human review, "do not submit sensitive… information" (6.1); paid tiers of the providers read here say prompts are not used for training (Gemini explicitly; others not checked) | before the first call, a one-screen notice: what is sent (the pasted text, answers), to whom, under the player's own account; the free-tier warning where it applies |
| AI disclosure | Anthropic (minors guideline) and OpenAI (TTS voices) require telling users they are dealing with AI (6.2, 7.2) | an "AI" mark on every generated item, story, grade, explanation and AI voice; a one-line note in settings |
| Outputs | Google claims no ownership of generated content (6.1); Anthropic and OpenAI output terms not checked here | if the build pipeline pre-generates content (e.g. a Russian story bank) with a model, check that provider's output terms before releasing it under CC BY-SA |
| Regions | Gemini: only Paid Services for API clients made available in the EEA, Switzerland, UK (6.1) | ambiguous for BYOK; recommend a paid key there |
| MIT / CC BY-SA licences | no provider term read here restricts a client app's own licence; the app ships no keys, no outputs and (unless WebLLM or Supertonic are hosted) no model weights | hosting model weights (Supertonic OpenRAIL-M, WebLLM models' own licences) would add licence duties: owner decision |
| EU transparency rules | (own knowledge, not checked in this session; not legal advice) the EU AI Act's transparency article requires that people know when they interact with an AI system and that synthetic content be identifiable, applying from August 2026 | the AI marks above cover the practical part |

**Tension with the standing rules:** "Everything stays on the player's device" is a fixed requirement. Any cloud model route sends the pasted material and the player's answers to a provider (under the player's own account). Keeping the no-model mode as the default, making every cloud route an explicit opt-in with the notice above, and preferring on-device routes where they suffice keeps the rule's intent; whether that is acceptable is the owner's call.

## 7. Reading arbitrary text aloud (lead's addition)

### 7.1 The browser's own `speechSynthesis` (Web Speech API)

Main source: the Readium Foundation's curated voice lists (`json/en.json`, `ja.json`, `ru.json`) and its platform notes (`docs/WebSpeech.md`) in https://github.com/readium/speech (BSD-3-Clause; last commit 2026-12-10), which took over the lists from https://github.com/HadrienGardeur/web-speech-recommended-voices (CC0) `[full text: repositories cloned and the JSON and docs read; several counts in the notes are dated April 2024 by the authors]`. Quality grades below (veryHigh / high / normal / low) are Readium's.

Japanese voices recommended by Readium:
- Edge (all desktop OSes): Microsoft Nanami Online (Natural, female) and Keita Online (Natural, male): **veryHigh**, but online only (Edge's natural voices are cloud voices).
- macOS / iOS / iPadOS: Hattori (male, **high**, downloadable), Kyoko and O-Ren (female, low–normal, preloaded), Otoya (male, low–normal, downloadable). Safari does not list downloadable voices at all (below), so on iPhone the practical default is Kyoko or O-Ren.
- Chrome desktop: "Google 日本語" (female, high) — preloaded but **online only**, and it breaks on utterances longer than about 14 seconds and fires no boundary events.
- Windows (offline, SAPI/OneCore): Microsoft Ayumi, Haruka (female) and Ichiro (male), **normal**.
- Android / ChromeOS: Google voices ja-jp-x-htm / jab / jac / jad, each in a `-network` and a `-local` variant (the local one works offline once the voice pack is installed), **high**.

Russian voices recommended by Readium:
- Edge: Svetlana (Natural, female), Ekaterina (female), Dmitry (Natural, male): **veryHigh**, online.
- macOS / iOS / iPadOS: Milena (female, preloaded), Katya (female) and Yuri (male, downloadable): low–normal.
- Chrome desktop: "Google русский" (female, high), online only, same 14-second bug.
- Windows: Microsoft Irina (female) and Pavel (male), **normal**, offline.
- Android / ChromeOS: Google ru-ru-x-dfc / ruc / rue (female) and rud / ruf (male), network and local variants, **high**.

English: 118 recommended voices (44 veryHigh Edge online voices; 21 high Android/ChromeOS; 11 high Apple; 13 normal Windows; the rest normal/low).

Platform quirks reported by Readium (same files):
- `getVoices()` gives name, voiceURI, lang, `localService` and default; `localService` (offline) "seems to be working as expected"; voiceURI is not a reliable identifier and names differ across browsers and even on one device; `default` is unreliable (Safari marks every voice default).
- Android Chrome returns an unfiltered list of languages/regions rather than the installed voices, localised to the system language; languages whose voice pack is not installed still appear, and selecting one silently falls back to an English voice; the user may have to go deep into system settings to download a voice pack and set a default voice per region. Samsung and Chrome on Android use `en_us`-style tags. Edge on Android returns no voices at all.
- Chrome desktop: 19 preloaded high-quality voices across 15 languages, all needing a network connection with no offline fallback; the 14-second bug.
- ChromeOS: Chrome OS, Android, Natural and eSpeak voice sets; Natural voices work offline after installation; voice packs can disappear after OS updates; first utterance of an Android voice can take up to a minute; eSpeak voices should be avoided.
- Edge desktop: 250+ online natural voices in 75 languages; no pitch control; some characters must be escaped.
- Safari (macOS and iOS): downloadable voices do not appear in the list; installing a higher-quality variant can make the preloaded voice disappear from Safari; all iOS browsers use Safari's engine. Siri voices are not available to the Web Speech API.
- Windows: natural voices (offline after download) exist only for a few languages and appear only in Edge, not in Chrome or Firefox.
- Firefox on macOS needs a reboot to see new voices; Firefox ships no voices of its own.

**Design reading (mine):** `speechSynthesis` can read pasted Japanese and Russian on every platform, but quality and offline availability vary from "very good, online" (Edge) to "robotic" (Apple preloaded Japanese/Russian, Windows legacy voices), and on Android the app cannot even tell whether a Japanese or Russian voice is really installed. For a verbatim-recall exercise the audio must be intelligible and stable; the app should (1) filter voices by `lang` and `localService`, rank them with Readium's lists (BSD-3, can be vendored with credit), (2) play a short test phrase and let the player confirm they understood it, (3) split text into sentence-sized utterances under ~14 s (Chrome desktop bug), and (4) never treat the browser voice as the only option for Japanese on iOS.

### 7.2 TTS APIs with a player's own key

**OpenAI.** Source: OpenAI, "Text to speech" guide, https://developers.openai.com/api/docs/guides/text-to-speech.md `[full text, stored copy 2026-12-10]`.
- **`tts-1`, `tts-1-hd` and `gpt-4o-mini-tts` are deprecated and shut down on 6 January 2027**; OpenAI suggests moving to `gpt-realtime-2.1-mini` through the Realtime API (a streaming session API, heavier to integrate for "read this passage"). Recommended voices for quality: marin, cedar.
- Japanese and Russian are among the supported languages; "Voices are currently optimized for English."
- "Our usage policies require you to provide a clear disclosure to end users that the TTS voice they are hearing is AI-generated and not a human voice."
- mp3 by default (opus, wav, pcm available); chunked streaming; wav/pcm for lowest latency. No prices on the guide; the pricing page lists gpt-realtime-2.1 audio output at $64 per 1M tokens (1.2a), mini price not captured.
- **Design:** do not build on OpenAI TTS now (three weeks until its speech models shut down).

**Google Gemini TTS (same key as the Gemini LLM).** From the Gemini pricing page (1.3): Gemini 2.5 Flash Preview TTS and Gemini 3.1 Flash TTS Preview are **on the free tier**; paid prices $0.50 / $1.00 per 1M text-input tokens and $10 / $20 per 1M audio-output tokens. Google Cloud's TTS pricing page states for Gemini-TTS that "Audio tokens correspond to 25 tokens per second of audio" (next source). With English speech at about 15 characters per second (my estimate), 1,000 characters ≈ 67 s ≈ 1,700 audio tokens ≈ **$0.017 (2.5 Flash TTS) – $0.034 (3.1 Flash TTS) per 1,000 English characters** on the paid tier, plus negligible text input. Japanese packs more speech into each character (roughly 6–8 characters per second, my estimate), so 1,000 Japanese characters ≈ 2–3 minutes ≈ $0.04–0.10. The Gemini terms (6.1) apply in full, including 18+ and free-tier human review.

**Google Cloud Text-to-Speech.** Source: Google Cloud, "Text-to-Speech pricing", https://cloud.google.com/text-to-speech/pricing `[full text, stored copy 2026-10-27]`.

| Voice type | $ per 1M characters | Free each month |
|---|---|---|
| Standard | 4 | 4M characters |
| WaveNet | 4 | 4M characters |
| Neural2 | 16 | 1M |
| Polyglot (preview) | 16 | 1M |
| Chirp 3: HD | 30 | 1M |
| Studio | 160 | 1M |
| Gemini-TTS (on Cloud) | per token (e.g. 3.1 Flash TTS: $1 / 1M text tokens, $20 / 1M audio tokens; 25 audio tokens per second) | none |

- Billing must be enabled even for the free allowance; spaces, newlines and SSML tags count; a Japanese character counts as one character (not per byte). New Google Cloud customers get $300 of credits. Nothing on the page about caching or replaying audio (the Cloud terms were not opened).
- Per 1,000 characters: $0.004 (Standard/WaveNet), $0.016 (Neural2), $0.03 (Chirp 3: HD) — and the monthly free allowance (1–4M characters) covers a daily learner's listening many times over.
- Browser use: Cloud TTS accepts API keys in principle; I did not verify CORS for `texttospeech.googleapis.com` (not opened). Setup is heavier than an AI Studio key (Cloud project, billing account, enabling the API, creating and restricting a key).

**Microsoft Azure AI Speech.** Source: Azure, "Speech pricing", https://azure.microsoft.com/en-us/pricing/details/speech/ `[full text in two parts; every pay-as-you-go price cell rendered as a placeholder, so only the free tier was readable]`. Free (F0) tier: neural text to speech, **0.5 million characters free per month**; pay-as-you-go lines exist for Neural / "Neural HD Flash" and Neural HD voices per 1M characters (prices not captured). The official JavaScript Speech SDK (`microsoft-cognitiveservices-speech-sdk` 1.53.0, MIT) "supports browser scenarios" `[hands-on: README]`; it talks to the service over WebSockets, so CORS is not the obstacle, but the player needs an Azure account, a Speech resource, its key and region. Japanese (Nanami, Keita) and Russian (Svetlana, Dmitry) neural voices are the same family that Edge exposes as "veryHigh" in 7.1.

**ElevenLabs.** Source: ElevenLabs, "API Pricing", https://elevenlabs.io/pricing/api `[full text, stored copy 2026-12-15]`. Per 1,000 characters: Flash/Turbo $0.04 (latency "~75ms", 32 languages), v4 Turbo $0.04 (90+ languages), v3 Conversational $0.04, v3 $0.08 (70+ languages), Multilingual v2 $0.08 (29 languages), v4 $0.08. Free/pay-as-you-go plan includes 10,000 (v4, v3, v2) or 20,000 (Flash, v4 Turbo, v3 Conversational) characters a month. The page names no individual languages and says nothing on free-plan commercial use or attribution (terms not opened). The Node SDK points to a separate browser SDK (`@elevenlabs/client`) `[hands-on: README]`; CORS for the plain TTS endpoint was not verified.

### 7.3 On-device neural TTS in the browser

- **Supertonic 3** (Supertone; released 2026-04-29 per its README): 99M-parameter ONNX model, 44.1 kHz, 31 languages including Japanese and Russian, runtime examples for the browser (WebGPU) among others; on the Minimax-MLS test set the README reports Japanese CER 4.61 % and Russian WER 3.99 % (English 2.06 %) `[full text: README in the git clone kept by R8 under tmp/tts-spike/]`. R8 found it the most reliable neural engine it tried for Japanese, about 145 MB as converted weights, no pitch-accent control, model licence BigScience OpenRAIL-M `[secondary: via R8]`. **Design:** for pasted text this is the only route that is offline after one download, private, free per use and decent in both target languages; it fits the Pages build (download once into the cache), not the single offline file. Running the model in the player's browser means distributing the model, so OpenRAIL-M's use restrictions would have to be passed on to players (R8 avoided this by shipping rendered clips only): a licence question for the owner.

### 7.4 Comparison for reading pasted text aloud

| Route | Where it works | Offline | JA / RU quality | Cost per 1,000 chars | Setup for the player | Terms to note |
|---|---|---|---|---|---|---|
| Browser `speechSynthesis` | everywhere | partly (Windows, Apple preloaded, Android `-local` voices) | from very good online (Edge) to robotic (Apple preloaded, Windows legacy); iPhone limited to Kyoko/O-Ren and Milena (7.1) | free | none (Android may need a voice pack) | none |
| claude.ai `tts` capability (lead's report) | only inside claude.ai | no | not researched | within the viewer's plan | none | Claude plan terms |
| Supertonic 3 in the browser (Pages build) | WebGPU/WASM browsers | yes after ~145 MB download | ja CER 4.6 %, ru WER 4.0 % on a benchmark; no pitch-accent control (7.3) | free | one download | OpenRAIL-M use restrictions passed to players (owner decision) |
| Gemini TTS (AI Studio key) | static page (same CORS as Gemini) | no | not evaluated here | ≈ $0.02–0.03 English, more for Japanese (paid); free tier exists | same key as the Gemini LLM | 18+, free-tier data use (6.1) |
| Google Cloud TTS | static page (CORS not verified) | no | WaveNet/Neural2/Chirp 3 HD voices for ja-JP and ru-RU exist (voice list not opened) | $0.004–0.03; 1–4M chars free monthly | Cloud project + billing + key | Cloud terms not opened |
| Azure Speech | browser SDK | no | same neural voices as Edge's "veryHigh" | not captured; 0.5M chars free monthly | Azure resource + key + region | not opened |
| ElevenLabs | browser SDK; REST CORS not verified | no | not evaluated here | $0.04–0.08; 10–20k chars free monthly | account + key | free-plan commercial/attribution terms not opened |
| OpenAI TTS | static page | no | "optimized for English" | not captured | key | **these TTS models shut down 2027-01-06**; disclosure of AI voice required (7.2) |

### 7.5 Recommendation for the verbatim listening exercise (mine)

1. **Default:** `speechSynthesis` with Readium-ranked voice choice (vendor the BSD-3 lists with credit), a 3-second test phrase before the first passage ("Could you understand this voice?"), sentence-sized utterances (Chrome desktop 14-second bug), and an automatic switch to **reading mode** for the language when no acceptable voice exists. Mark the audio "device voice".
2. **Inside claude.ai:** prefer the `tts` capability when present.
3. **Pages build, opt-in "better offline voice":** Supertonic 3 in the browser, if the owner accepts its licence; cache the model; synthesise each passage once and keep the audio in IndexedDB for replays.
4. **BYOK voice:** offer Gemini TTS for players who already use a Gemini key (one key, free tier) and Google Cloud TTS for players who want a large free monthly allowance; ElevenLabs and Azure as "other providers". Skip OpenAI TTS (models shut down on 6 Jan 2027). Cache synthesised audio locally per passage so replays cost nothing; label it as an AI voice.
5. Verbatim training of what is *heard* is more sensitive to voice quality than other exercises: a garbled word becomes an unfair error. Grade only against the text, and let the player mark "the voice was unclear here" to drop that word from scoring.

Platform quirks not covered by Readium (own knowledge, not verified in this session): mobile Safari starts speech only after a user gesture; `getVoices()` may be empty until the `voiceschanged` event (which Safari may not fire), so poll briefly; speech pauses when the tab goes to the background.

## 8. Sources and how much I read

Web (WebFetch returns a model summary; "full text" = whole page fetched and queried):
- Anthropic, Pricing — https://platform.claude.com/docs/en/about-claude/pricing `[full text]`
- Anthropic Help Center, Guidelines for organizations serving minors — https://support.claude.com/en/articles/9307344 `[full text, summarised by the tool]`
- Anthropic, Spend Limits API (Korean page; Enterprise per-user limits, not API keys) — https://platform.claude.com/docs/ko/manage-claude/spend-limits-api `[full text; not applicable]`
- S. Willison, "Claude's API now supports CORS requests…", 23 Aug 2024 — https://simonwillison.net/2024/Aug/23/anthropic-dangerous-direct-browser-access `[full text]`
- OpenAI, Pricing — https://developers.openai.com/api/docs/pricing `[full text, two queries; most tables unlabelled in the summary]`
- OpenAI, Spend limits — https://developers.openai.com/api/docs/guides/spend-limits.md `[full text]`
- OpenAI, Text to speech guide — https://developers.openai.com/api/docs/guides/text-to-speech.md `[full text]`
- OpenAI Developer Community, CORS outage thread (Oct 2025) — https://community.openai.com/t/chat-completions-api-endpoint-down-blocked-any-web-browser-request/1362527 `[full text]`
- OpenAI Developer Community, BYOK policy thread, page 3 — https://community.openai.com/t/openais-bring-your-own-key-policy/14538?page=3 `[full text of page 3]`
- Google, Gemini Developer API pricing — https://ai.google.dev/gemini-api/docs/pricing `[full text of first 100k of 106k characters]`
- Google, Gemini API rate limits — https://ai.google.dev/gemini-api/docs/rate-limits.md.txt `[full text]`
- Google, Gemini API Additional Terms of Service, version of 17 Oct 2025 — https://ai.google.dev/gemini-api/terms-archive/terms_10_17_25 `[full text of that archived version]`
- Google Cloud, Text-to-Speech pricing — https://cloud.google.com/text-to-speech/pricing `[full text]`
- Chrome for Developers, The Prompt API (updated 21 Oct 2026) — https://developer.chrome.com/docs/ai/prompt-api `[full text]`
- web.dev, WebGPU is now supported in major browsers (25 Nov 2025) — https://web.dev/blog/webgpu-supported-major-browsers `[full text]`
- Microsoft, Local Network Access in Edge (Mar 2026) — https://learn.microsoft.com/en-us/deployedge/ms-edge-local-network-access `[full text]`
- Microsoft Azure, Speech pricing — https://azure.microsoft.com/en-us/pricing/details/speech/ `[full text, two parts; prices were placeholders]`
- OpenRouter, OAuth PKCE — https://openrouter.ai/docs/guides/overview/auth/oauth.md `[full text]`
- OpenRouter, Limits — https://openrouter.ai/docs/api/reference/limits.md `[full text]`
- ElevenLabs, API pricing — https://elevenlabs.io/pricing/api `[full text]`
- OWASP, HTML5 Security Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html `[full text]`
- API Status Check, "Mistral API CORS error" and "Groq API CORS error" (2 Aug 2026) — https://apistatuscheck.com/blog/mistral-api-cors-error, https://apistatuscheck.com/blog/groq-api-cors-error `[full text; weak sources]`
- DEV Community, "Why your AI API throws CORS errors…" — https://dev.to/swift-logic-io218/why-your-ai-api-throws-cors-errors-and-what-to-do-about-it-1mp `[full text; no provider facts]`
- Hines et al. 2024, spotlighting — https://arxiv.org/abs/2403.14720 `[full text]`
- Shi et al. 2025, defending Gemini against indirect prompt injections — https://arxiv.org/abs/2505.14534 `[full text, first 100k of 170k characters]`
- Henkel et al. 2023, LLM grading of reading-comprehension answers — https://arxiv.org/abs/2310.18373 `[full text]`
- Gurin Schleifer et al. 2026, quality-conditioned agreement in short-answer scoring — https://arxiv.org/abs/2605.07647 `[full text]`
- Zhang et al. 2025, can LLMs design good questions based on context — https://arxiv.org/abs/2501.03491 `[full text]`
- Jin, Dugan & Callison-Burch 2026, beginner-friendly Japanese generation — https://arxiv.org/abs/2506.04072 `[full text, first 100k of 212k characters]`
- Kamzela, Lango & Dušek 2025, SRS-Stories — https://arxiv.org/abs/2512.18362 `[full text, first 100k of 159k characters]`
- Song et al. 2023, GEE! grammar error explanation — https://arxiv.org/abs/2311.09517 `[full text]`

Hands-on (container; no code from the packages was run):
- npm tarballs unpacked and read: `@anthropic-ai/sdk` 1.21.0, `openai` 7.76.0, `@google/genai` 3.10.0, `groq-sdk` 1.6.0, `@mistralai/mistralai` 4.2.0, `@elevenlabs/elevenlabs-js` 2.83.0, `microsoft-cognitiveservices-speech-sdk` 1.53.0, `@mlc-ai/web-llm` 0.2.89, `@huggingface/transformers` 4.3.2, `@types/dom-chromium-ai` 0.0.18, `@readium/speech` 0.11.0; npm metadata of `kuromoji`, `@patdx/kuromoji`, `lindera-wasm-web-ipadic`, `budoux`, `tiny-segmenter`, `snowball-stemmers`, `az`, `@nlpjs/lang-ru`.
- Git clones read: https://github.com/readium/speech (`json/en.json`, `ja.json`, `ru.json`, `docs/WebSpeech.md`; BSD-3-Clause) `[full text]`; https://github.com/HadrienGardeur/web-speech-recommended-voices and https://github.com/HadrienGardeur/read-aloud-best-practices (CC0; READMEs) `[full text]`.
- Supertonic README in R8's git clone under `tmp/tts-spike/` `[full text of the language list, platform and benchmark sections]`.
- Not possible: CORS preflights from the container — the proxy refuses all API and documentation hosts, so every CORS statement above rests on SDK code and documents, not on my own requests.

Earlier notes used: R8 (`docs/research/R8-japanese-tts.md`) for Supertonic 3 size, licence and accent behaviour `[secondary: via R8]`.

## Not opened

- Anthropic, models overview and rate-limits pages (exact context window of Haiku 5.5, tier limits) — https://platform.claude.com/docs/en/about-claude/models/overview — fetch budget; the Models API gives limits at run time.
- Anthropic, Workspaces announcement / workspace spend limits — https://anthropic.com/news/workspaces — whether API keys can be capped per workspace.
- Anthropic and OpenAI commercial terms (output ownership, account-holder age, BYOK) — needed before pre-generating CC BY-SA content with a model and for the minors question.
- Current Gemini API terms (later than 17 Oct 2025) — https://ai.google.dev/gemini-api/terms — the search returned only archived versions.
- Gemini free-tier rate limits per model (shown only in AI Studio, which needs an account).
- OpenAI Standard price of gpt-6-luna and gpt-6.1-terra (tier labels lost in the fetch summary) and the gpt-realtime-2.1-mini price — https://developers.openai.com/api/docs/pricing.
- Mistral, Groq and DeepSeek official pricing and CORS behaviour — fetch budget; weak secondary sources only.
- Ollama FAQ on `OLLAMA_ORIGINS` defaults (whether `file://` is allowed) and LM Studio's CORS setting — e.g. https://objectgraph.com/blog/ollama-cors/, https://www.simplified.guide/ollama/origins-set; one guide redirected to an unreturned host.
- Chrome's own Local Network Access page (I read Microsoft Edge's).
- Azure Speech pay-as-you-go TTS prices (page renders them with scripts) and Azure/Google/ElevenLabs terms on storing and replaying synthesised audio; ElevenLabs free-plan commercial-use and attribution terms; CORS for Google Cloud TTS and the ElevenLabs REST endpoint.
- Google Cloud TTS voice list for ja-JP and ru-RU, and any listening-quality evaluation of Japanese/Russian TTS voices.
- Gemini API "spend caps" (Medium article) — https://medium.com/@shubhamnv2/gemini-api-spend-caps-explained-googles-new-cost-controls-are-late-but-here-s-how-to-use-them-aa9e65b15471.
- An evaluation of small on-device models (Gemini Nano, ≤ 4B open models) on question generation, grading or Japanese/Russian story writing — none found within budget.
- EU AI Act transparency article and its 2026 application status — stated from own knowledge only.
