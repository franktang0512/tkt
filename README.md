# 教檢刷題

為台灣「中等學校教師資格考試」做的刷題網站。只練選擇題，一題接一題作答，答完馬上看到對錯和詳解。

- **四科**：國語文能力測驗、教育理念與實務、學習者發展與適性輔導、課程教學與評量
- **內建題庫**：115 年度歷屆試題，共 100 題，每題都標註了領域、主題，並附詳解
- **刷到會為止**：每題作答時選「確定」或「不確定」。答錯、或答對但不確定的題目會再出現，直到確定且答對為止
- **結算**：依領域統計一次答對率，告訴你哪個領域最弱
- **讀本**：四科共 19 章重點整理，每章對應一個領域，讀完可以直接刷那一章的題目；作答時也能隨時打開對應章節
- **可匯入題庫**：JSON 格式，可以自己出題或請 AI 仿造出題（見 [docs/題庫格式.md](docs/題庫格式.md)）
- **純靜態網站**：沒有後端、沒有資料庫，紀錄只存在開著的網頁裡，關掉就清空

## 本機執行

需要 [Node.js](https://nodejs.org/) 20.19 以上（建議 LTS 版）。

```bash
npm install
npm run dev      # 開發模式，打開終端機顯示的網址
npm run build    # 打包成靜態網站，輸出在 dist/
```

## 發布到 GitHub Pages

1. 在 GitHub 建立 repo，把這個資料夾推上去（分支 `main`）
2. 到 repo 的 **Settings → Pages → Build and deployment → Source** 選 **GitHub Actions**
3. 之後每次推送到 `main`，[.github/workflows/deploy.yml](.github/workflows/deploy.yml) 會自動打包並發布

網址會是 `https://<你的帳號>.github.io/<repo 名稱>/`。自己的電腦不需要安裝 Node.js，GitHub 會負責打包。

## 專案結構

```
src/
  banks/          內建題庫（JSON），放進來就會出現在選單
  lib/banks.js    題庫載入與格式驗證
  lib/drill.js    刷題流程：出題順序、錯題重複出現、結算
  components/     首頁設定、作答、結算畫面
  notes/          讀本：index.js 是章節目錄，各科目資料夾裡是 Markdown 章節
scripts/
  fetch_tqa.py    從教育部考試網站下載歷屆試題 PDF
  pdf_to_bank.py  把試題 PDF＋答案 PDF 轉成題庫 JSON 草稿
docs/題庫格式.md  題庫格式、AI 出題提示詞、新增年度的步驟
```

## 題目來源與聲明

歷屆試題與參考答案來自教育部[教師資格考試網站](https://tqa.rcpet.edu.tw/TEA_Exam/TEA03.aspx)。依著作權法第 9 條，依法令舉行的考試試題不得為著作權的標的。

**詳解、讀本、領域與主題分類都不是官方資料**，是整理者依官方答案撰寫的，可能有錯，請以官方公告與教科書為準。法規類題目依出題當年的法規，之後若修法可能不適用。
