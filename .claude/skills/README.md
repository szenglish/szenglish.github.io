# 專案內建的 Claude skills

用 Claude Code 開這個 repo 時會自動載入，不需要另外安裝。

| Skill | 用途 | 來源 |
|---|---|---|
| `frontend-design` | 做新頁面或改版時的設計原則，避免模板感、AI 感 | Anthropic 官方（Apache 2.0） |
| `web-design-guidelines` | 檢查無障礙、表單、動畫、圖片等網頁細節，輸出 `檔案:行號` 清單。用法：「幫我 review christmas.html」 | Vercel（MIT），規則檔鎖定版本，不會連網更新 |

更新第三方 skill 前，先讀過新版內容再換。
