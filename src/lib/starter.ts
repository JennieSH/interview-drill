import experience from '../../example/experience.md?raw'
import frontend from '../../example/frontend.md?raw'
import templateEn from '../../example/template.en.md?raw'
import templateZh from '../../example/template.zh.md?raw'
import type { Bank, Lang } from '../types.ts'
import { parseMarkdown } from './parse.ts'

/** 內建的範例題庫。代號不能和使用者的題庫相同，匯入自己的題目時才能只移除範例。 */
const EXAMPLES = [
  { code: 'example:experience', label: '經驗與行為題（範例）', text: experience },
  { code: 'example:frontend', label: '前端題（範例）', text: frontend },
]

export const isExample = (code: string) => EXAMPLES.some((e) => e.code === code)

export const exampleBank = (now: Date): Bank => ({
  format: 'interview-drill-bank',
  version: 1,
  generatedAt: now.toISOString(),
  sources: EXAMPLES.map(({ code, label }) => ({ code, label })),
  questions: EXAMPLES.flatMap(({ code, text }) => parseMarkdown(text, code).questions),
})

export const template = (lang: Lang) => (lang === 'zh' ? templateZh : templateEn)

const RULES_ZH = `格式規則：
- 完全照範本的標題層級、粗體標籤和 > 引用。題目用「### Q1. 題目」，放在「## 分類」底下，題號不能重複。
- 只有中文的題目：不要加英文題目，也不要加「**English**」。
- 只有英文的題目：寫成「### Q1. English question」，不要加「**中文**」，追問寫成「**Follow-up: Why?**」。
- 中英文都有的題目：題目的下一行要有粗體的英文題目，每個答案都要同時有「**中文**」和「**English**」，追問寫成「**追問 / Follow-up：中文 / English**」。`

const RULES_EN = `Format rules:
- Follow the template exactly: heading levels, bold labels and > quotes. Write questions as "### Q1. Question" under a "## Category" heading, and never repeat a number.
- Questions in English only: don't add "**中文**".
- Questions in both Chinese and English: write "### Q1. 中文題目", put the English question in bold on the next line, give every answer both "**中文**" and "**English**", and write follow-ups as "**追問 / Follow-up：中文 / English**".`

const sample = (lang: Lang) => `\`\`\`\`markdown\n${template(lang)}\`\`\`\``

/** 讓使用者貼給自己的 AI 工具，網站不會自己送出任何內容。 */
export const convertPrompt = (lang: Lang) =>
  lang === 'zh'
    ? `請把我的筆記整理成面試練習用的題庫，輸出成一個 Markdown 檔（.md）。不能產生檔案時，把全部內容放在一個程式碼區塊裡，前後不要加說明。

內容規則：
- 只用筆記裡有的內容。不要編造經歷、數字或成果。
- 不確定的地方寫【確認】，不要自己補。整題沒有答案時，保留語言標籤，答案寫成「> 【確認】」。
- 保留筆記原本的語言，不要翻譯。筆記有幾題就整理幾題，不要漏掉。

${RULES_ZH}

範本：

${sample(lang)}

我的筆記（貼在下面，或附上檔案）：
`
    : `Turn my notes into a question bank for interview practice, as one Markdown (.md) file. If you can't create a file, put everything in a single code block with no text around it.

Content rules:
- Use only what is in my notes. Never make up experience, numbers or results.
- Write [Confirm] where something is unclear instead of filling it in. If a question has no answer, keep the language label and write "> [Confirm]" as the answer.
- Keep the original language. Don't translate. Include every question in my notes.

${RULES_EN}

Template:

${sample(lang)}

My notes (pasted below or attached):
`

/** errors：檔名、行號和說明，已經排成文字 */
export const fixPrompt = (lang: Lang, errors: string) =>
  lang === 'zh'
    ? `請修正我附上的面試題庫，只改格式，不要改寫或補上答案。缺少的內容寫【確認】。改完輸出完整的 Markdown 檔（.md）。

要修正的地方：
${errors}

${RULES_ZH}

範本：

${sample(lang)}

我的題庫（貼在下面，或附上檔案）：
`
    : `Fix the format of my interview question bank. Don't rewrite answers or fill in missing ones; write [Confirm] where content is missing. Return the complete Markdown (.md) file.

What to fix:
${errors}

${RULES_EN}

Template:

${sample(lang)}

My question bank (pasted below or attached):
`
