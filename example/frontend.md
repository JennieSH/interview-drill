# 前端題（範例）

## 一、JavaScript

### Q1. 下面的程式會印出什麼？
**What does this print?**

```js
console.log('A')
setTimeout(() => console.log('B'), 0)
Promise.resolve().then(() => console.log('C'))
```

答案 / Answer：`A`、`C`、`B`

**中文**：同步的程式先執行，接著是 microtask（Promise），最後才是 `setTimeout`。

**English**: Synchronous code runs first, then microtasks such as promises, and finally `setTimeout`.

## 二、CSS

### Q2. Flexbox 和 Grid 怎麼選？
**How do you choose between Flexbox and Grid?**

| | Flexbox | Grid |
|---|---|---|
| 方向 / Axis | 一個 / One | 兩個 / Two |
| 適合 / Good for | 按鈕列 / Toolbars | 版面 / Page layout |

**中文**：排一列或一欄用 Flexbox，要同時對齊列和欄用 Grid。

**English**: I use Flexbox for a single row or column, and Grid when rows and columns both need to line up.
