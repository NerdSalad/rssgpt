# Prompts

## Post generation: replace these with the RSS-GPT prompts

The four post-generation files here are **working placeholders**. They're short and follow the redesign's guardrails, so the pipeline runs end to end until the real RSS-GPT prompts arrive.

| File | Used when the story comes from |
|---|---|
| `post_generation_system.txt` | the BJP's own channel, or general news that doesn't mention the BJP |
| `post_generation_opposition_system.txt` | an opposition channel: Congress or Samajwadi (set in `config/tenants.json`) |
| `post_generation_own_party_system.txt` | someone else's channel (in practice general news), when the story mentions the BJP |
| `post_generation_user.txt` | every generation: field guide plus `{payload_json}` |

A system prompt **must keep the OUTPUT FORMAT block** (`Headline:` / `Social Media Post:` / `Hashtags:`), because `pipeline/generator.py` parses those labels.

The code adds these instructions on top of every prompt, so a prompt doesn't need to repeat them:
- the language override, which goes first;
- the platform's character limit;
- a refinement note, when the user refines a post;
- the research rules, when research is present.

`_ambedkargpt_reference/` holds AmbedkarGPT's original post prompts, for their structure only. They're written for the opposite side, so don't use them as they are.

## Research and fact-check

These prompts are inherited from AmbedkarGPT. `corroboration_system.txt` was changed to look for material that backs the BJP and the central government. The stance labels (`SUPPORTS_RULING` / `SUPPORTS_OPPOSITION`) are unchanged; `backend/rssgpt.py` decides which one a post leads with.
