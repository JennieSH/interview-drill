# 給 AI 工具的說明

用途在 [README.md](README.md)，指令、題目格式和程式結構在 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)，先讀這兩份。這裡只寫容易做錯的事。

## 個人資料

- 題庫、備份和 `data/` 含個人經歷，不能 commit，也不能放進 `public/`、`src/`、測試、範例、截圖，或傳到外部服務。
- 需要範例資料時用 `example/`，內容必須是虛構的。
- 網站沒有後端，不要加上會把題目或練習紀錄傳出去的功能。

## 練習紀錄

- 紀錄靠題目 ID（`code` + 題號）對應。不要改現有的 `code` 或重新編號，插入新題用 `Q4-1`。
- 改 IndexedDB 或備份檔的格式時，舊資料和舊備份要能繼續用。

## 把筆記整理成題庫

- 使用者的原稿預設只能讀。要修改或新增檔案，先問過使用者。
- 照 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#question-format) 的題目格式，並參考 `example/`。每題都要有中文和英文答案。
- 不要編造經歷、數字或成果。不確定的地方寫【確認】，網站會標示「待補」。
- 改題目格式時，`example/` 的範本和 `src/lib/starter.ts` 的提示詞要一起改。
- 用 `npm run convert` 檢查格式，照錯誤訊息的行號修正。

## 改程式

- 快捷鍵刻意避開 Vimium，換鍵前先確認沒有衝突。
- 熟練度不能只用顏色表示，也要有文字。文字對比至少 4.5。
- 改底色時，`src/style.css`、`src/lib/theme.ts`、`index.html` 和 `public/manifest.webmanifest` 要一起改。
- 開發伺服器固定用 5173 埠。瀏覽器的資料跟著網址走，換埠會看不到原本的資料。
- 改完要通過 `npx tsc`、`npm test` 和 `npm run build`。改到 `practice/` 時，再跑 `npm run practice:solutions`。
