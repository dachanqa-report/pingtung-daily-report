# 屏東飼料廠 製程與成品品質化驗日報（Q-10）線上版

網頁版製程日報：上傳 NIR 匯出 Excel 自動填入、依 R-20 飼料成份製程管制標準表自動判定、品質指數與本月累計平均／標準差、匯出與原日報相同格式的 Excel（屏東廠、data、Sheet1 三個分頁）。資料存在 Google 試算表。

## 網址
- GitHub Pages：https://dachanqa-report.github.io/pingtung-daily-report/
- Apps Script 網頁版：https://script.google.com/macros/s/AKfycbxioIpmEueosa3NqCq015aaZKePVJVxnxzTrgMBRY1B-QSLflTbUamBGQYFVxcu5JT92Q/exec

## 檔案
- `index.html`：網頁（在 Apps Script 內用 google.script.run，在 GitHub Pages 上透過 Apps Script 網址的 POST API 存取試算表）
- `Code.gs`：Apps Script 後端（日報讀寫、標準表版本、doPost API、選用的 Gemini AI 照片辨識）
- `q10-template.xlsx`：日報空白範本，由「屏東廠製程成品日報1151117.xlsx」清除當日數據而成，含三個分頁：
  - 屏東廠：Q-10 日報（標準用 VLOOKUP 對 Sheet1，累計平均值／標準差指向 data 分頁）
  - data：本月明細，每個品項依當月樣品數自動展開列數
  - Sheet1：飼料成份製程管制標準表（網頁預設標準，115/11/03 版）

## 網頁功能
- 上傳已完成的日報：讀第一頁當天數據；data 分頁的本月其他日期樣品可補進系統；檔案內標準表可一併更新
- 上傳飼料成份製程管制標準表：存到試算表「標準表版本」，之後判定、匯出的 Sheet1 和第一頁右下角日期都用新版

## 更新方式
1. 在 Apps Script 編輯器修改程式碼.gs／index.html 後存檔
2. 部署 → 管理部署作業 → 編輯 → 版本選「新版本」→ 部署（網址不變）
3. 同步把 index.html 更新到這個 repo，GitHub Pages 才會是新版


## 物理分析圖片匯入

新增「上傳物理分析計算數據」：圖片辨識、原始重量核對、日期確認、品項選擇、計算預覽與套用。採用使用者提供的 feed-nir-draft-to-excel-v3 規則：百分比 = 篩重 /（總重 - 袋重）×100，四捨五入至兩位；堅牢度保留手抄百分比。

- 粉料三篩：>6目、6~10目、<35目；粒料：含粉率、堅牢度；碎粒：上層、下層篩。
- 品項依品管編號優先，其次名稱／代號；多批次或不明品名需手選。沒有自動勾選辨識結果。
- 日期必須和日報一致，並勾選已核對，才可填入。無效淨重、篩重超限、類型不符、品管編號不符都會擋下整批，避免部分寫入。
- 套用只更換該品項物性；缺值留空，清除舊原始重量；NIR 成分保留。原始重量存入日報 JSON 的 physicalDraft，並在 Excel data 分頁末尾附核對記錄。
- 玉米獨立核對與儲存，不計入成品品質指數；粗玉米上限 5%／下限 50%／上限 3%，細玉米上限 2%。
- NIR 匯入優先從樣品編號擷取 C 開頭品管編號。Excel 物性需另外勾選，預設僅匯入化學分析與樣品資料，避免前日模板物性殘留。
- 同一固定品項有多筆 NIR 樣品會停止套用，需先處理批次對應。

### AI 服務

頁面最上方提供「AI 辨識設定」：輸入自己的 Gemini API Key，按「套用金鑰」，再按「測試連線」或上傳圖片開始辨識。金鑰欄位使用 password 遮蔽；套用後清空輸入欄，只保留在此頁面的記憶體，沒有寫入 localStorage、sessionStorage、日報或 Google 試算表，離開或重新整理頁面即清除。

本次金鑰模式由瀏覽器直接呼叫 Google Gemini（x-goog-api-key header），不經 Apps Script；圖片辨識使用該金鑰的 API 額度。連線測試只讀取模型清單，不傳送圖片。金鑰不放在 URL 或請求內文，頁面不顯示 Google 回傳的完整錯誤內文；清除金鑰會取消未完成的請求。套用金鑰後呼叫 Google models 清單 API，讀取並分頁合併支援 generateContent 的 Gemini 候選模型，排除語音、嵌入、圖片生成等用途模型；選擇清單內的穩定 Flash 優先，不再硬編碼預設模型名稱。下拉選單可自行切換；「重新讀取模型」可更新可用清單，辨識前會確認選項存在。清單可見不代表額度或圖片請求一定成功，仍以實際 API 回應為準。

若沒有本次金鑰，仍可使用 Apps Script 指令碼屬性 GEMINI_API_KEY（若後端已設定）。兩者都未設定時，保留手動輸入與圖片預覽。辨識後仍須核對數據再套用。

驗證：`node gemini-key.test.cjs` 檢查金鑰生命週期、請求目的地、錯誤隱藏、無儲存、取消請求及後端備援；不需也不使用真實金鑰。

### 後端修正

saveDay 原本以區域變數 data 儲存明細列，遮蔽同名月報參數，造成 writeData_ 收不到每月分頁 payload；改名為 detailRows。更新 Code.gs 後需在 Apps Script 發布新版本；只更新 GitHub 不會更新 Apps Script 部署。

### 驗證與部署

執行 `node physical-import.test.cjs`：驗證扣袋重、零值、欄位、日期、批次、整批驗證、成分保留、應用程式啟動與後端月報參數。可傳入本機 NIR JSON 測試資料路徑作為第二個參數；私人分析資料不應提交到公開 repo。

1. 把 index.html 與 Code.gs 同步到 Apps Script，發布新版本（保留原網址）。
2. 網頁填入本次金鑰即可辨識；共用後端模式才需要設定指令碼屬性 GEMINI_API_KEY。
3. 將本次 index.html、Code.gs、README.md、physical-import.test.cjs 提交至 GitHub main，等待 Pages 部署完成。
4. 實際上傳同日 NIR Excel 和物性圖片，核對後填入、儲存並重新載入驗證。

GitHub Pages 與 Apps Script 是獨立部署：更新本儲存庫會發布 GitHub Pages；Code.gs 的修正必須另在 Apps Script 發布新版本。AI 功能是否可用以網站讀取到的 aiEnabled 狀態為準。

### 服務忙碌重試

圖片辨識只對 HTTP 502、503、504 自動重試，最多兩次（總共三次請求），約 2 秒、4 秒加少量隨機延遲；尊重 Retry-After，若服務要求等待超過 10 秒則保留錯誤讓使用者稍後再試。總逾時仍為 60 秒。400、401、403、404、429 及無回應的網路錯誤不自動重送。進度會顯示於辨識區，提供「取消辨識」，取消或清除金鑰會中止請求及重試等待。失敗保留圖片與日報資料，不自動更換模型；可由使用者改選其他模型後再辨識。自動重試不保證服務恢復，也未以使用者真實金鑰進行辨識驗證。

### NIR 照片區塊移除

已移除「AI 辨識 NIR 照片」整個區塊與相關前端事件、預覽及套用邏輯。NIR Excel 匯入、AI 金鑰設定與物理分析圖片辨識保留；物性功能使用的圖片壓縮與 Gemini 請求工具維持共用。

### 一鍵存data資料庫

頂部新增「一鍵存data資料庫」：以目前選取日期為準，先重新讀取雲端已儲存日報，再儲存當日日報與明細，明確呼叫既有 saveData API 更新 `data 民國年.月份` 分頁。資料按品項累積，包含樣品資料、NIR 成分及物性，並重算平均值與標準差；同日重按更新原資料，不重複新增。NO SAMPLE 與未填數值不納入樣品平均，完整日報仍保存在日報資料 JSON。

使用既有後端 API，這次只需部署 GitHub Pages。狀態列會區分日報儲存失敗與日報已儲存但 data 同步失敗；後者可重按重試。讀取歷史失敗時不寫入，等待期間的新編輯保留草稿。

驗證：`node data-save.test.cjs` 測試每日更新、歷史保留、重複點擊、欄位對應、零值、NO SAMPLE、錯誤與草稿保留。

### 肉前碎粒辨識
NIR 名稱「肉前 /散碎粒」「肉前／碎粒」「肉前(碎粒)」優先對應肉雞固定品項 n10（11033），避免被標準表肉前粒料的前綴攔截。物性兩欄對應 >6目及 <20目；肉前散粒仍保留粒料分類。既有已套用資料請重新匯入並確認後儲存。
