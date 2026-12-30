# Interview Drill

English | [繁體中文](README.zh-TW.md)

Practice interview questions out loud, using your own notes. The app picks a question, you answer it aloud, compare with the answer you wrote, and rate yourself.

It is for people who keep interview answers in Markdown and prepare in Chinese, English or both. The interface is available in English and Traditional Chinese.

**[Open the app](https://jenniesh.github.io/interview-drill/)** (it starts empty; load the example or import your own questions)

## Features

- **Spend more time on weak spots.** Questions you rated **Weak** come back sooner, mixed in with other questions.
- **Prepare in two languages.** Switch any question and answer between Chinese and English while you practice. You can also write a question in just one of them, and the language switch is hidden for it.
- **Rehearse follow-ups too.** Follow-up questions appear one at a time, with their answers hidden until you ask.
- **Keep your answers private.** Questions and practice history stay on your device, and the app opens without a network connection after the first visit.

## Screenshots

| Choose what to practice | Check the answer and rate yourself | Browse all questions |
|---|---|---|
| <img src="docs/screenshots/home.png" width="260" alt="Home page with what the next round contains, a level bar, and categories to choose from"> | <img src="docs/screenshots/practice.png" width="260" alt="Practice page with a question, its answer, and three self-rating buttons"> | <img src="docs/screenshots/list.png" width="260" alt="Question list with search, filters, and the latest rating for each question"> |

Dark mode on a computer:

<img src="docs/screenshots/desktop-dark.png" width="800" alt="Question list in dark mode at desktop width">

The screenshots show the Chinese interface with the fictional questions in [`example/`](example/).

## Getting started

**Just looking?** Open the app and press **Load** next to **Try an example** to get 4 made-up questions.

To use your own questions:

1. **Prepare a Markdown file.** If you already have one, import it as it is. It works when each question has a heading like `### Q1. Question` under a `## Category` heading, with the answer below. If you use only one language, no language labels are needed. If not, the home page has two ways to start:
   - **Markdown template:** download it and fill it in.
   - **AI prompt:** if your questions are in Word, Notion or another format, copy the prompt and give it to an AI tool with your notes. Notes may contain personal information, so first make sure you are comfortable sharing them with the tool.
2. Go to **Settings**, press **Import** and pick your file. You can pick several at once.
3. The app checks the format. If something is wrong, it lists the line numbers and imports nothing. Fix the file, or press **Copy fix prompt** to have an AI tool do it, then import again.
4. Look over the changes, then press **Apply**. The example questions are removed.
5. Go to **Practice** and press the button at the bottom, such as **Practice 5 questions**.

### On iPhone

Open the app in Safari, choose **Share → Add to Home Screen**, and always open it from the Home Screen after that. Import your questions there, because Safari and the Home Screen app may not share data.

To move a file from a Mac, send it with AirDrop, save it to Files, then import it.

## Using the app

### Practice

1. The home page shows what the next round contains. To narrow it down, press a question bank's name to open it and choose one or more categories. Leave them all unselected to practice everything.
2. Press the line under the number of questions, such as **No timer · 中文**, to open **Practice settings**. You can set the number of questions (5, 10 or no limit), a 60 or 120 second countdown, the question language, and **Priority only**, which limits the round to questions you marked as priority and appears only if you marked some. With a countdown on, you can also turn on a sound for when time is up.
3. Answer out loud. The app asks your device to keep the screen on for up to 5 minutes per question. Then press **Show answer**.
4. Rate yourself **Weak**, **So-so** or **Solid**. If you press the wrong one, use **Undo**.
5. At the end of the round, you see how each question changed since last time, and can practice the ones you rated **Weak** again. To leave early, press **End** or go back.

### Find a question

**Questions** lists everything. Search by title, filter by question bank, level or priority, then press a question to practice only that one.

### Keyboard shortcuts

These work during practice:

| Key | Action |
|---|---|
| `Space` | Next step |
| `Q` `W` `E` | Rate **Weak** / **So-so** / **Solid** after seeing the answer |
| `C` | Switch the question language |

They avoid the default keys of the Vimium browser extension.

### App language

The interface follows your browser's language: Chinese if it is set to Chinese, English otherwise. To change it, choose **System**, **中文** or **English** next to **Language** in **Settings**. This is separate from the language of your questions.

### Dark mode

The app follows your system setting. To change it, choose **System**, **Light** or **Dark** next to **Theme** in **Settings**. On a wide screen, you can also press the sun or moon in the navigation bar. The choice is remembered in that browser.

### Update your questions

Edit your Markdown file and import it again. The app finds the matching question bank by file name or by its questions, and leaves your other question banks alone. It shows what was added, changed or removed before you apply it. Your practice history is kept.

To take out a whole question bank, press **Remove** next to its name in **Settings**. Its practice history is kept.

## Your data

- **Data stays in one browser.** It survives closing the tab or restarting, but other browsers, private windows and other addresses can't see it. Clearing the site's data or removing the app from the Home Screen deletes it, and it doesn't move to a new device by itself.
- **Back up regularly.** Press **Back up now** on the **Settings** page. A backup has your questions, full history and settings. The home page reminds you when you have new history and more than 30 days have passed since the last backup. You can dismiss the reminder for 14 days.
- **Persistent storage lowers the risk, but is not a backup.** The app asks the browser not to clear your data automatically, and the **Settings** page shows whether the browser agreed.
- **Restore** by importing the backup file in a new browser. If the app has no data yet, your settings come back too.
- **Combine two devices:** back up A, import on B, back up B, import on A. Records you already have are skipped, so nothing appears twice, and each device keeps its own settings.
- **Return to an earlier backup:** press **Clear all data**, then import the file. Importing never removes existing records.
- **Backups are not encrypted.** They contain personal information, so don't put them anywhere public or shared.

## FAQ

1. **Why is the app empty when I open it?**

   The app doesn't load any questions by itself. Load the 4 example questions or import your own.

2. **I imported my questions, but they are gone on another browser or device. Why?**

   Each browser keeps its own data. Move it with a backup file.

3. **Why do I still see the old version after an update?**

   Close every tab of the site, or the app on iPhone, and open it again.

4. **Which devices have been tested?**

   Practice, import and offline use were checked in a Chromium-based browser on macOS, at desktop and phone sizes. The iPhone steps have not been rechecked on a real device for this README.

5. **Can I use AI to turn my notes into questions?**

   Yes. Copy the **AI prompt** from the home page or **Settings**. The app doesn't send anything to AI tools itself. Notes may contain personal information, so first make sure you are comfortable sharing them with the tool.

## How it's built

- **React and TypeScript, with no backend.** Questions and history are stored in the browser with IndexedDB, so personal answers are never uploaded by the app.
- **A custom Markdown parser** turns notes into questions and reports mistakes by file and line number, so the notes stay the single source.
- **A service worker generated at build time** saves the whole app for offline use and switches versions only after old pages are closed, so an open page never loses its files.
- **Backups that merge.** Every practice record has its own ID, so two devices can be combined without a server or duplicates.
- **Tests and deployment** run through Vitest and GitHub Actions, which publishes to GitHub Pages.

The repository also has 8 JavaScript and React [coding exercises](docs/DEVELOPMENT.md#coding-exercises) with tests and solutions.

## Development

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for setup, the question format, code structure and deployment.

## License

[MIT](LICENSE)
