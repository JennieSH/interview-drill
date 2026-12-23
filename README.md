# interview-drill

面試練習網站：抽題 → 自己開口回答 → 對答案 → 自評。題目用 Markdown 寫，中英文都能練，Mac 和 iPhone 都能離線使用。

沒有後端，題庫和練習紀錄只存在你的裝置上，網站本身不含任何題目。

| 選範圍 | 對答案、自評 | 題目列表 |
|---|---|---|
| <img src="docs/home.png" width="260" alt="首頁：四種熟練度的題數、練習設定，以及可以多選的分類"> | <img src="docs/practice.png" width="260" alt="答題畫面：題目、答案，以及不會、普通、熟三個自評按鈕"> | <img src="docs/list.png" width="260" alt="題目列表：搜尋和篩選，每題顯示上次的自評"> |

支援深色模式：

<img src="docs/desktop-dark.png" width="800" alt="桌機寬度的深色模式題目列表">

圖片裡是 `example/` 的範例題目。

## 快速開始

需要 Node.js 26（版本寫在 `.nvmrc`）。

```bash
npm ci
npm run convert:example
npm run dev
```

打開 http://localhost:5173，在「資料」頁匯入 `data/example-bank.json`，就能用範例題目試玩。

## 換成自己的題庫

1. 建立設定檔：`mkdir -p data && cp example/sources.json data/`
2. 修改 `data/sources.json`：
   - `folder`：題庫資料夾，相對於設定檔的位置，也可以寫絕對路徑。
   - `sources`：每個 Markdown 檔一筆。`label` 是顯示的名稱，`file` 是檔名。
   - `code`：英文代號，會變成題目 ID 的開頭。**開始練習後就不要改**，否則練習紀錄會對不起來。
3. 照下面的格式寫題目，可以參考 `example/` 的兩個檔案。

`data/` 不會被 commit，題庫和設定都不會進 git。

題庫和紀錄存在瀏覽器裡，關掉分頁或重開機都還在。但資料跟著瀏覽器和網址走：換瀏覽器、用無痕視窗，或本機網址和部署後的網址之間，資料都不互通，要用備份檔搬過去。

## 更新題庫

題目以你的 Markdown 為準，轉檔只會讀取，不會修改。

1. 修改 Markdown。把【確認】和 `[Confirm]` 都改掉後，「待補」標籤會自動消失。
2. 執行 `npm run convert`，產生 `data/bank.json`。
3. Mac：在網站的「資料」頁選這個檔案，看過變動後按「套用」。
4. iPhone：用 AirDrop 傳過去，存到「檔案」，再從主畫面的 App 匯入。

要用別的設定檔或輸出位置：`npm run convert -- --config <設定檔> --out <輸出檔>`。輸出檔在 repo 裡只能放 `data/`。

轉檔失敗時會列出檔名和行號，也不會動到舊的 `bank.json`。

### 題目格式

```markdown
## 一、分類 / Category

### Q1. 中文題目
**English question**

**中文**

> 中文答案

**English**

> English answer

**追問 / Follow-up：中文追問 / English follow-up**

（追問的答案，格式和上面一樣）
```

- 短答案可以寫在同一行：`**中文**：答案`、`**English**: Answer`。
- 其他段落會當成「給自己的提醒」，和答案分開顯示。
- `## 優先準備…` 底下的 `1. Q4、Q4-1 說明` 會標成「優先」。
- **不要改現有的題號**，練習紀錄靠題號對應。要插入新題就用 `Q4-1`。

新增題庫檔案：在 `data/sources.json` 的 `sources` 加一筆。

## 備份與兩台裝置合併

在「資料」頁按「匯出備份」。備份檔含題庫和全部紀錄，匯入另一台就會合併，重複匯入也不會多算。

- 合併兩台：A 匯出 → B 匯入 → B 匯出 → A 匯入。
- 還原：在新的瀏覽器匯入備份檔。
- 超過 7 天沒備份，而且有新紀錄時，首頁會提醒。

備份檔沒有加密，不要放到公開或共用的地方。可以放在 `data/`，這個資料夾不會被 commit，但**刪掉專案資料夾或執行 `git clean -x` 時會一起消失**，所以另外要存一份到別處。

## 快捷鍵

練習時可用：空白鍵下一步、`Q` `W` `E` 自評「不會 / 普通 / 熟」（看過答案後）、`C` 切換語言。

這幾個鍵避開了 Vimium 的預設按鍵，不用另外設定。要換鍵時改 `src/components/PracticePage.tsx` 的 `RATING_KEYS` 和 `LANG_KEY`，以及畫面底部的提示。

## 深色模式

預設跟著系統。按導覽列的太陽或月亮可以切換，選擇會記在這個瀏覽器；切回和系統一樣時，就繼續跟著系統。

## iPhone

先用 Safari 開啟網站，選「分享 → 加入主畫面」，之後固定從主畫面開啟。Safari 和主畫面的資料可能不互通，所以要在主畫面的 App 裡匯入。

## 手寫題

`practice/` 有 8 題，題目要求寫在每個檔案的開頭。

```bash
npm run practice debounce
```

存檔後會自動重跑測試。寫完可以對照 `practice/solutions/`，想重練就用 `git restore practice/debounce.ts` 還原。

## 部署

推到 GitHub 的 `main` 後，`.github/workflows/deploy.yml` 會自動測試並部署。第一次要先到 repo 的 Settings → Pages，把 Source 改成 **GitHub Actions**。

部署新版後，要把網站的分頁（或 iPhone 的 App）全部關掉再開，才會換成新版。

推上去之前，確認沒有題庫、備份或個人資料：

```bash
git ls-files
```

## 檢查

```bash
npm test
npm run practice:solutions
npm run build
npm run preview
```

套件版本是固定的，不需要定期升級。要升級時一次升一個，再跑一次上面的檢查。

## 程式結構

| 位置 | 內容 |
|---|---|
| `scripts/parse.ts` | 把 Markdown 解析成題目 |
| `scripts/convert.ts` | 轉檔指令，決定寫到哪裡 |
| `scripts/sources.ts` | 讀取並檢查題庫來源設定 |
| `example/` | 範例題庫和設定 |
| `scripts/offline.ts` | build 時產生離線用的 service worker |
| `src/lib/select.ts` | 抽題順序和熟練度 |
| `src/lib/importing.ts` | 檢查匯入檔、列出變動、合併紀錄 |
| `src/lib/backup.ts` | 備份檔和備份提醒 |
| `src/lib/db.ts` | IndexedDB 讀寫 |
| `src/lib/theme.ts` | 深色模式 |
| `src/components/` | 畫面 |

## 使用 AI 工具

規則寫在 [AGENTS.md](AGENTS.md)，`CLAUDE.md` 會指向它。可以請 AI 把你的筆記整理成題庫格式，但筆記可能含個人資訊，先確認你能接受把內容傳給該工具。

## 授權

[MIT](LICENSE)
