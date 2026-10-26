# Prompts

## Post generation

| File | Used when the story comes from | Stance |
|---|---|---|
| `post_generation_system.txt` | the BJP's own channel, or general news that doesn't mention the BJP | carry the party's message, with a contrast against the opposition's record |
| `post_generation_opposition_system.txt` | an opposition channel: Congress or Samajwadi (`config/tenants.json`) | answer them: hold them to their record and their own past words |
| `post_generation_own_party_system.txt` | general news about the BJP | speak for the party, favourable or critical |
| `post_generation_user.txt` | every generation | field guide plus `{payload_json}` |

Every system prompt **must keep the OUTPUT FORMAT block** (`Headline:` / `Social Media Post:` / `Hashtags:`), because `pipeline/generator.py` parses those labels.

The code adds these on top of every prompt, so a prompt doesn't need to repeat them:
- the language override;
- the platform's character limit;
- the user's refinement note;
- the research rules.

All three prompts share the same guardrails:
- facts only from the supplied material;
- no hostility to any religion, community or caste;
- no invented quotes;
- no unreported accusations against named people.

## Leader voices (`voices/`)

A post written in a leader's voice (`voice` in the USER PROFILE, from `rssgpt.VOICES`) gets one line asking for that speaking style. A voice with a file here, `voices/<slug>.txt`, also gets that file: a short style guide built from the leader's own speeches.

- `trivedi.txt`: Dr. Sudhanshu Trivedi, "the scholar-debater" (Rajya Sabha speeches, press conferences).
- `patra.txt`: Dr. Sambit Patra, "the press-conference prosecutor" (Lok Sabha speeches, BJP press conferences, debates).

Each guide takes the technique only (structure, devices, register) and lists what is never imitated: slurs, traitor labels, communal or personal attacks, unsourced claims. Keep a guide short, because every line of prompt costs the generator reasoning tokens. The full research behind them, with transcript evidence, is in `design/voice-research/`.

The opposition prompt's CRAFT section is the same research boiled down for every opposition post: the scholar's way for an "informative" tone, the prosecutor's way for "assertive".

## The payload the writer sees

| Field | Where it comes from |
|---|---|
| `news`, `transcript`, `source_video_chunks` | the story and its own video |
| `ideology_chunks` | the BJP corpus (`rssgpt_bjp` namespace): framing only |
| `research` | the claims in the story, checked against the web (`claim_extraction_*`, `corroboration_*`, `factcheck_*`, `research_angles_*`) |
| `historical_context` | `pipeline/context_research.py`: planned by `history_queries_*`, extracted by `history_facts_*`. Each fact is kept only if its quote is found verbatim on a fetched page. |
| `opposition_record` | Congress and Samajwadi corpora and knowledge graphs (from AmbedkarGPT), matched to the story |
| `ambedkar_reference` | Dr. Ambedkar's *Writings and Speeches* on Memgraph, only when `MEMGRAPH_URI` / `MEMGRAPH_USERNAME` / `MEMGRAPH_PASSWORD` are set |

Research and context are cached per story in the `research_cache` collection in RSS-GPT's database. A story is researched once, however many people write about it.

Web search tries SearXNG at `SEARXNG_URL` first, then DuckDuckGo, which needs no key.

`_ambedkargpt_reference/` holds AmbedkarGPT's originals, for comparison only.
