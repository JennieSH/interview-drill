# Development

## Setup

You need Node.js 26 (see [`.nvmrc`](../.nvmrc)).

```bash
npm ci
npm run convert:example
npm run dev
```

Open http://localhost:5173, go to **Settings**, and import `data/example-bank.json` to try the app with the example questions.

The dev server always uses port 5173 and stops with an error if the port is taken. Browser data belongs to one address, so a different port would not show your existing questions and history. The local and deployed sites don't share data either. Use a backup file to move it.

## Question banks

Your Markdown files are the source. The converter only reads them and writes a JSON file that you import into the app.

To try the examples, run the commands in [Setup](#setup) through `npm run convert:example`, then import `data/example-bank.json`.

### Use your own questions

1. Create a config file:

   ```bash
   mkdir -p data && cp example/sources.json data/
   ```

2. Edit `data/sources.json`:
   - `folder`: the folder with your Markdown files. Use an absolute path, or one relative to the config file.
   - `sources`: one entry per Markdown file. `label` is the name shown in the app and `file` is the file name.
   - `code`: a short ID made of letters, numbers and `-`. It becomes the start of every question ID. **Don't change it after you start practicing**, or your history will no longer match.
3. Write questions in the [format below](#question-format). The two files in [`example/`](../example/) are a good starting point.
4. Create `data/bank.json`:

   ```bash
   npm run convert
   ```

5. Import `data/bank.json` on the **Settings** page.

To add another file later, add an entry to `sources`.

Git ignores `data/`, so your questions and config are never committed.

To use another config or output file:

```bash
npm run convert -- --config <config file> --out <output file>
```

Inside the repo, output is only allowed in `data/`. It is never allowed in the folder with your Markdown files.

If conversion fails, it lists the file names and line numbers to fix, and leaves the existing output file unchanged.

### Question format

```markdown
## 一、分類 / Category

### Q1. 中文題目
**English question**

**中文**

> 中文答案

**English**

> English answer

**追問 / Follow-up：中文追問 / English follow-up**

(The follow-up's answer, in the same format as above)
```

- A short answer can go on one line: `**中文**：答案`, `**English**: Answer`.
- A question can be in one language only. The language switch is then hidden for it.
  - Chinese only: leave out the English title and every `**English**` answer.
  - English only: write the English question after the number (`### Q1. Tell me about yourself`), leave out every `**中文**` answer, and write follow-ups as `**Follow-up: Why?**`.
  - If only part of a language is missing, conversion fails, because that is usually a mistake.
- Other paragraphs become notes to yourself, shown apart from the answer.
- Under a `## 優先準備…` or `## Priority questions` heading, lines such as `1. Q4、Q4-1 reason` or `1. Q4, Q4-1 reason` mark those questions as **Priority**. The priority filters are hidden when the bank has none.
- Questions containing `【確認】` or `[Confirm]` are tagged **Incomplete**. The tag goes away once you replace them all and convert again.
- **Don't change existing question numbers.** History is matched by number. To insert a question, use a number such as `Q4-1`.

### Where to keep backups

You can put backup files in `data/`, which is not committed. **Deleting the project folder or running `git clean -x` deletes them too**, so keep another copy somewhere else.

## Coding exercises

`practice/` has 8 exercises. The requirements are at the top of each file.

```bash
npm run practice debounce
```

Tests run again each time you save, and fail until you write the solution. Compare your work with `practice/solutions/`. To start over:

```bash
git restore practice/debounce.ts
```

## Checks

```bash
npx tsc
```

```bash
npm test
```

```bash
npm run practice:solutions
```

```bash
npm run build
```

To view the production build, including offline support, which the dev server doesn't have:

```bash
npm run preview
```

Package versions are pinned and don't need regular upgrades. When you do upgrade, change one package at a time and run the checks again.

## Deployment

Pushing to `main` on GitHub runs [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml), which tests, builds and publishes the site to GitHub Pages. Before the first deployment, open Settings → Pages in the repo and set Source to **GitHub Actions**.

After a deployment, close every tab of the site (or the app on iPhone) and open it again to get the new version.

Before pushing, check that no question banks, backups or personal data are included:

```bash
git ls-files
```

## Code structure

| Path | Purpose |
|---|---|
| `scripts/parse.ts` | Parses Markdown into questions |
| `scripts/convert.ts` | The convert command; decides where output goes |
| `scripts/sources.ts` | Reads and checks the question bank config |
| `scripts/offline.ts` | Generates the service worker for offline use at build time |
| `example/` | Example questions and config |
| `src/lib/select.ts` | Question order and levels |
| `src/lib/importing.ts` | Checks imported files, lists changes, merges history |
| `src/lib/backup.ts` | Backup files and reminders |
| `src/lib/db.ts` | Reads and writes IndexedDB |
| `src/lib/persistence.ts` | Asks for persistent storage and reports its status |
| `src/lib/i18n.ts` | All interface text, in Chinese and English |
| `src/lib/language.ts` | Which languages a question has |
| `src/lib/wakeLock.ts` | Keeps the screen on while answering, for up to 5 minutes |
| `src/lib/theme.ts` | Dark mode |
| `src/components/` | Pages and UI |

### Stored data

- Importing a backup only adds records whose ID is not already there. It never replaces or removes records. Settings are restored only when the app has no data.
- Backups made before `app`, `settings` and `theme` were added must keep working. Give new fields a default, and raise `version` only when older versions of the site can't read the file.
- All sites under the same `github.io` account share browser storage. Start every storage name with `interview-drill`, and never call `localStorage.clear()` or delete databases you don't own.

### Change the interface text

Edit `zh` and `en` in `src/lib/i18n.ts`. `npx tsc` fails if one language is missing a text. English is longer, so check it at phone width. The convert command prints its messages in Chinese only.

### Change the keyboard shortcuts

Edit `RATING_KEYS` and `LANG_KEY` in `src/components/PracticePage.tsx`, and the hint at the bottom of the practice page. The current keys avoid Vimium's defaults, so check for conflicts first.

### Change the app icon

- `public/icon.svg` is the browser tab icon and the mark in the desktop header. Its background is transparent.
- `docs/app-icon.svg` is the phone icon. Phones do not support transparency and crop the corners themselves, so it has a solid background and **no rounded corners**.

The drill shape is the same in both files, so change them together. Then export `icon-180.png`, `icon-192.png` and `icon-512.png` from `docs/app-icon.svg` into `public/`.

## AI tools

Rules for AI tools are in [AGENTS.md](../AGENTS.md), and `CLAUDE.md` points to it.
