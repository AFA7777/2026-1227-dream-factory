# Aifan の夢工廠

1分鐘療癒小遊戲。像素風 2D 等角的霓虹夜街電玩店：操作小人走到機台前，點螢幕放大就能進入遊戲。

網站：https://afa7777.github.io/2026-1227-dream-factory/

## 新增一台機台

1. 把 16:9 封面圖放進 `covers/`。
2. 在 `games.js` 複製一個 `{ ... }` 區塊，改 `id`、`name`（5 字內最好看）、`url`（https）和 `cover`，刪掉 `thumb` 和 `focus`。
3. 推送到 `main`，店面會自動多一台。

網頁裡的「＋加機台」只會存在當下那台裝置的瀏覽器。

## 檔案

| 檔案 | 內容 |
| --- | --- |
| `index.html` | 頁面、抬頭顯示、機台特寫、加機台表單 |
| `arcade.js` | 像素場景、走路、音效 |
| `games.js` | 機台清單 |
| `fonts/cubic11.woff2` | [俐方體11號 Cubic 11](https://github.com/ACh-K/Cubic-11) 的常用字子集 |

純 HTML / CSS / JS，不需要建置。
