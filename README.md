# interview-drill

面試練習網站：抽題 → 自己開口回答 → 對答案 → 自評。沒有後端，題庫和練習紀錄只存在你的裝置上，網站本身不含任何題目。

需要 Node.js 26（版本寫在 `.nvmrc`）。

```bash
npm ci
npm run dev
```

題庫和紀錄存在瀏覽器裡，關掉分頁或重開機都還在。但資料跟著瀏覽器和網址走：換瀏覽器、用無痕視窗，或本機網址和部署後的網址之間，資料都不互通，要用備份檔搬過去。

## 更新題庫

題目以 `../career-prep` 的 Markdown 為準，轉檔只會讀取，不會修改。

1. 修改 Markdown。把【確認】和 `[Confirm]` 都改掉後，「待補」標籤會自動消失。
2. 執行 `npm run convert`，產生 `data/bank.json`。
3. Mac：在網站的「資料」頁選這個檔案，看過變動後按「套用」。
4. iPhone：用 AirDrop 傳過去，存到「檔案」，再從主畫面的 App 匯入。

位置不同時可以指定：`npm run convert -- --from <題庫資料夾> --out <輸出檔>`。輸出檔在 repo 裡只能放 `data/`。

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

新增題庫檔案：在 `scripts/convert.ts` 的 `SOURCES` 加一行。現有的 `code` 不要改，原因同上。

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
| `scripts/convert.ts` | 轉檔指令，決定讀哪些檔案、寫到哪裡 |
| `scripts/offline.ts` | build 時產生離線用的 service worker |
| `src/lib/select.ts` | 抽題順序和熟練度 |
| `src/lib/importing.ts` | 檢查匯入檔、列出變動、合併紀錄 |
| `src/lib/backup.ts` | 備份檔和備份提醒 |
| `src/lib/db.ts` | IndexedDB 讀寫 |
| `src/lib/theme.ts` | 深色模式 |
| `src/components/` | 畫面 |
