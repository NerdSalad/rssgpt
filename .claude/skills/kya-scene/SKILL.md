---
name: kya-scene
description: Status of the content pipeline - AmbedkarGPT news watcher (YouTube refusals, publishes), RSS-GPT Topic Cards, the Sangh video loop, and the DeepSeek balance. Use when the user says "kya scene", "status", "pipeline kaisa chal raha", or asks whether the watcher / topic cards / Sangh loop are running. Not for the status of the current coding task.
---

# Kya scene: pipeline status

Read-only. Run the checks, then answer in Hinglish, short, problems first.

## 1. Checks (one PowerShell call)

```powershell
$w = "D:\Comdur\Ambedkar Gpt\backend\outputs\watch\watch.log"
"--- WATCHER"; Get-Content $w -Tail 400 | Select-String -Pattern "fetched=|published=|exited|refus|tick failed|Traceback" | Select-Object -Last 12 | ForEach-Object { $_.Line }
"--- TASKS"; foreach ($t in "RSS-GPT Topic Cards","RSS-GPT Sangh Watcher") { try { $i = Get-ScheduledTaskInfo $t -ErrorAction Stop; "$t | last=$($i.LastRunTime) result=$($i.LastTaskResult) next=$($i.NextRunTime)" } catch { "$t : not found" } }
"--- TOPIC CARDS LOG"; Get-Content "D:\Comdur\rssgpt-tasks\topic_cards.log" -Tail 40 | Select-String -Pattern "speakers:|headlines:|feed snapshot|deepseek balance|Traceback|Error" | ForEach-Object { $_.Line }
"--- SANGH"; Get-Content "D:\Comdur\rssgpt-ml\data\sangh_loop.log" -Tail 8
"--- SANGH PROCESS"; Get-CimInstance Win32_Process -Filter "Name like 'python%'" | Where-Object CommandLine -like "*sangh_loop*" | Select-Object -First 1 ProcessId, CreationDate
"--- NOW (UTC)"; (Get-Date).ToUniversalTime().ToString("yyyy-MM-dd HH:mm")
```

Topic cards in the database (from `D:\Comdur\RSS_GPT`, read-only):

```bash
backend/.venv/Scripts/python.exe -c "from backend.db.mongo import db; from datetime import datetime, timedelta, timezone; c=db['topic_cards']; d=c.find_one(sort=[('published_at',-1)],projection={'published_at':1}); print('newest card', d and d.get('published_at')); w={'published_at':{'\$gte':datetime.now(timezone.utc).replace(tzinfo=None)-timedelta(days=3)}}; n={**w,'speaker.hi':''}; print('feed (3 days):', c.count_documents(w), 'cards;', c.count_documents({**n,'speaker_anchor':True}), 'show Anchor;', c.count_documents({**n,'speaker_anchor':{'\$ne':True}}), 'show no name'); t=db['topics'].find_one(projection={'built_at':1}); print('topics built', t and t.get('built_at'))"
```

## 2. What to report

- **Watcher:** did the last round finish? Which channels fetched or published, and when YouTube last refused. Flag `tick failed` or a Traceback: last time it was a BOM in the channel JSON, and the watcher stopped for 41 h.
Start with the answer to "is all the news up to date?": every channel, the feed and गरम मुद्दे current or not, and what is behind (a channel not fetched yet, the PC was off, गरम मुद्दे older than the feed). Then:

- **Topic Cards:** last run time and result (0 = ok), the newest card's time (more than about 2 h old during the day means something is stuck), and of the feed's cards (the last 3 days, what users see) how many show "एंकर" and how many show no name at all. Cards older than the feed are not shown, so they are not counted.
- **गरम मुद्दे:** when they were last built (`topics built`). Built by hand only; if older than the feed's news, offer the ~$0.03 rebuild.
- **DeepSeek:** the `deepseek balance` line. Below $5, say "recharge karo".
- **Sangh loop:** fetching, or waiting on news refusals? How many transcripts are left? If no python process is running and the log has stopped, say so.

Watcher times are UTC (IST = UTC + 5:30). Tell the user times in IST.

## 3. Rules

- Don't restart, stop or change any task or service here. If something is broken, say what and offer the fix.
- Never route around a YouTube block (no VPN, proxy or cookies). News comes before Sangh.
- End with `Cost impact: $0` (checks only).
