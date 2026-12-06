CHALL 4 - LETTER BY LETTER
==========================

A bank locked out a finance user because someone outside had her
brand-new password. The only place she wrote it down was her company's
AI assistant.

Type:        DFIR -> Detection engineering (agent trace forensics ->
             detection)
Difficulty:  Intermediate
Time:        45-75 minutes
Skills:      Indirect prompt injection, AI agent memory poisoning,
             Reading agent tool-call traces, Decoding covert
             exfiltration, Detection and response planning
Format:      Browser game. Runs offline, with nothing to install.

GETTING STARTED
---------------
1. Get this folder onto your computer: clone the repository, or download
   it as a ZIP from GitHub and unzip it.

2. Open this folder and double-click play.html. It opens in your web
   browser (Chrome, Firefox, Edge or Safari). This is the game, and
   where you read the briefing and submit every answer. There is no
   server and no sign-up, and nothing leaves your machine.

3. Read the briefing, then choose a mode and a timebox and click "Begin
   investigation". The clock starts then.

4. Investigate in the Logs and Evidence tabs and answer the objectives
   on the right. A wrong pick or a rejected plan tells you why it is
   wrong.

5. When every objective is done, you get your score, the full story of
   what happened, and links to the real incidents that inspired this
   challenge. Click "End investigation" to stop early.

MODES
-----
- Challenge mode: hints are locked. Solve it cold.
- Guided mode, deeper hints: hints that get more specific, ending with
  the exact query to run. Each hint costs points.
- Guided mode, walkthrough: step-by-step guidance that follows your
  progress. Steps are free; your score is marked as a walkthrough.

TIPS
----
- In Logs, click "Query help" for the query language. It takes two
  minutes to learn. Click any cell to filter on it, and click a field
  name to count its values.
- Use the Notebook tab for your notes. It also records your hints and
  wrong answers.
- Your progress is saved in your browser. "Restart" in the top bar wipes
  it and starts again.
- Prefer your own tools (jq, pandas, a SIEM)? The raw events are in
  files/artifacts/logs.json. You still answer in the game.

WHAT IS IN THIS FOLDER
----------------------
readme.txt   This file.
play.html    The game. Start here.
files/       Logs, evidence and the game itself. Keep it
             next to play.html and do not rename it.

ABOUT THE DATA
--------------
Everything here is fictional: the company, people, accounts, keys, IP
addresses and domains. Credentials are obviously fake (they end in
EXAMPLE), and nothing in this folder is malicious. The lab target is
intentionally insecure for training, and only for that.
