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
backend/.venv/Scripts/python.exe -c "from backend.db.mongo import db; c=db['topic_cards']; d=c.find_one(sort=[('published_at',-1)],projection={'published_at':1}); print('newest card', d and d.get('published_at')); print('nameless speakers', c.count_documents({'speaker.hi':''}))"
```

## 2. What to report

- **Watcher:** did the last round finish? Which channels fetched or published, and when YouTube last refused. Flag `tick failed` or a Traceback: last time it was a BOM in the channel JSON, and the watcher stopped for 41 h.
- **Topic Cards:** last run time and result (0 = ok), the newest card's time (more than about 2 h old during the day means something is stuck), and the count of nameless speakers.
- **DeepSeek:** the `deepseek balance` line. Below $5, say "recharge karo".
- **Sangh loop:** fetching, or waiting on news refusals? How many transcripts are left? If no python process is running and the log has stopped, say so.

Watcher times are UTC (IST = UTC + 5:30). Tell the user times in IST.

## 3. Rules

- Don't restart, stop or change any task or service here. If something is broken, say what and offer the fix.
- Never route around a YouTube block (no VPN, proxy or cookies). News comes before Sangh.
- End with `Cost impact: $0` (checks only).
