# Channel word giveaway

This feature is disabled by default and is for the main Node/Telegraf deployment, not the tgcloud serverless handlers.

## Setup

Set `GW_CHANNEL_ID` to the giveaway channel's numeric Telegram ID or @username. Link a discussion group to that channel in Telegram. Give the bot channel administrator rights (Post Messages; Edit Messages recommended) and discussion group administrator rights so it receives all comments. Optionally set `GW_DISCUSSION_CHAT_ID` to the exact linked group numeric ID as an extra check. Restart the Node service.

The configured treasury owner can send `/gw on` or `/gw off` in bot DM only. `/gw` shows status. On starts five rounds, first immediately. The next round starts 180 seconds after payout (never before the winner notification is delivered) and the fifth stops automatically. Off stops future rounds; an already selected winner is still paid. Incorrect guesses receive no response. Edited messages, bots, anonymous senders, and unrelated posts are ignored. If there is no correct guess, the active question remains open until answered or stopped.

## Persistence and safety

One singleton in DB1 giveaway_state stores a monotonic cursor and only active session data. Completed/canceled question details are removed, leaving the cursor and idle state. Do not reset the cursor, reorder, edit, or remove old bank entries; append unique words only. Finite bank exhaustion stops instead of repeating; five unused words are required to start. Most rewards are 200k–400k. The exact word is checked case-insensitively, trimming surrounding spaces.

The first candidate opens a two-second arbitration window, preferring the lowest Telegram group message ID among correct comments delivered before the deadline. Telegram can delay updates beyond that window or drop updates during restart; absolute ordering across missing/delayed updates is not guaranteed. The linked root is validated using Telegram automatic-forward metadata and exact question text. The payout and active state transition use a DB1 transaction with the existing DB2 ledger outbox; a retry cannot pay twice. Financial audit rows remain as required by existing wallet accounting, without question, answer, or post IDs. Insufficient treasury after a winner is selected delays payout until funds are available. The initial budget check is not an escrow; other games may spend treasury funds. Telegram replies/edits are external operations and cannot be exactly-once; a notification can repeat after an ambiguous send/crash, but balance credit cannot.

A channel send with an uncertain outcome is not repeated automatically. An authentic matching automatic forward reconciles it; otherwise the session stops after two minutes. A failed winner notification is retried after a lease expires; if the original comment was deleted the result may be sent without a reply. Use the existing single bot deployment; avoid running two separate bot instances against different databases. Runtime state is recovered by the scheduler after restart. The idle scheduler does not repeatedly query the database; use a single Node bot runtime for this feature.
