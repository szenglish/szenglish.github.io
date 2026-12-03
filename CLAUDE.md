# 樹人醫專應用英語科學會網站

給 Claude（和接手的人）看的專案規則。對使用者一律用繁體中文。

## 架構

- 純靜態網站，部署在 GitHub Pages（`.github/workflows/deploy.yml`，push 到 `main` 就發布）。
- 內容由幹部在 `/admin`（Sveltia CMS，設定在 `admin/config.yml`）編輯，存成 `content/*.json`。
- 部署時 `scripts/build_data.py` 把 `content/` 轉成 `data/site.json`（不進版控）和 `news/<id>/` 分享頁。本機改完先跑一次確認沒錯。
- 頁面用原生 JS 從 `data/site.json` 渲染，用 `textContent` 放文字，不用 `innerHTML`。
- 能讓幹部在後台改的內容，就做成後台欄位，不要寫死在程式裡；新欄位要同步更新 `網站內容操作說明.md`。

## Git

- 後台會直接 commit 到 `main`，push 前一定先 `git fetch origin main` 並合併，不要蓋掉幹部的修改。
- 合併到 `main`（等於上線）前要先問過負責人。
- 部署失敗出現 "No artifacts named github-pages"／"Multiple artifacts" 是 GitHub 暫時性問題：重新觸發 workflow_dispatch，不要 re-run 失敗的 job，也不要推空 commit。

## 設計

做新頁面或改版前先讀 `.claude/skills/frontend-design`；做完用 `.claude/skills/web-design-guidelines` 檢查一次。截圖看過電腦（1280）和手機（390）兩種寬度再交付。

### 共通

- 頁首左上角放白色 LOGO（`assets/images/logo.webp` 加 `filter: brightness(0) invert(1)`）。
- 不要用：全大寫英文小標、標題上方的裝飾性小標籤、連結或按鈕後面加 → ↗、暖奶油色底（#F4F1EA 一類）、每張卡片一樣的圓角加灰色陰影、每個區塊都有淡入動畫。
- 動畫最多一個主要時刻（通常是主視覺），並尊重 `prefers-reduced-motion`。
- 字體只用有授權可上網的（Google Fonts 等）。幹部提供的字體要先確認授權允許網頁嵌入。
- 文案用學生看得懂的白話，按鈕寫清楚按了會怎樣。

### 主網站（`css/style.css`）

深藍 `#20272f`、金 `#f2c66d`、酒紅 `#8b1a20`、白底；字體 Noto Sans TC，大標 Anton。

### 活動專頁（例：聖誕市集 `christmas.html`、`css/christmas.css`）

- 設計從當年的活動主視覺延伸，不另外發明風格。
- 聖誕市集配色取自海報：紅 `#cb0216`、松綠 `#19592d`、奶油白 `#fff0de`、糖果黃 `#f7c64a`、雪地冷白 `#f2f6fa`（頁面底色）。字體：粉圓（Huninn）、Lilita One（數字）、Noto Sans TC（內文）。
- 主視覺是兩張去背圖疊起來（`assets/images/christmas/kv-santa.webp`、`kv-type.webp`），寬螢幕兩側用 `kv-edge-*.png` 延伸，不要裁到聖誕老公公的帽子或底下的時間。
- 吉祥物（`mascot-wreath`、`mascot-wave`、`snowman`）當貼紙點綴，不能蓋到文字或連結。
