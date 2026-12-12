# 青島八大關 · 海岸漫遊

以秋日的八大關為靈感製作的 Three.js 步行場景。可從濱海步道、花石樓、公主樓及銀杏大道四處起步，沿相連的街道自由行走。建築採程序建模，街道、地形及景點距離經過藝術化調整。可遊覽範圍為戶外道路。

## 執行

建議使用 Node.js 22.12 以上版本及開啟硬體加速的 WebGL 2 瀏覽器。

```sh
npm ci
npm run dev
```

- `npm run build` 產生可供靜態伺服器使用的 `dist/`。
- `npm run preview` 在本機預覽正式建置。
- `npm run offline` 另行產生可直接開啟的 `dist/Badaguan.html`，內含程式、字型與素材，可在無網路的環境使用。

## 部署到 GitHub Pages

在儲存庫的 **Settings → Pages → Build and deployment** 將 **Source** 設為 **GitHub Actions**。推送到 `master` 時會自動建置並部署 `dist/`，也可在 **Actions → Deploy to GitHub Pages → Run workflow** 手動部署。

## 操作

| 動作 | 操作方式 |
| --- | --- |
| 行走 | W、A、S、D，按住 Shift 加速，或按住滑鼠右鍵向前 |
| 轉向 | 按住滑鼠拖曳或使用方向鍵 |
| 縮放 | 滾輪或 + / − |
| 前往景點 | 下方縮圖或數字鍵 1 至 4 |
| 返回所選景點的起點 | 指南針或 R |
| 隱藏及顯示介面 | H |
| 觸控 | 左側滑動行走，右側拖曳視角，在右側雙指縮放 |

音效以 Web Audio 合成。開啟右上角的喇叭後，可聽到隨位置改變的海浪和林間環境音。切換黃昏時，天空、海面、窗戶與街燈會隨之變化。

## 素材與參考

- 地標外形、街樹及路牌參考[青島新聞網老建築圖集](https://www.qingdaonews.com/content/2016-10/11/content_11790550.htm)、[青島日報秋景照片](https://www.dailyqd.com/guanhai/126287_2.html)及[八大關實景照片](https://you.ctrip.com/sight/qingdao5/50529.html)。景點縮圖取自本專案實際渲染。
- 天空與材質使用 Poly Haven 的 CC0 素材，經裁切及壓縮以便即時渲染。素材包含 [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)、[Concrete Pavement](https://polyhaven.com/a/concrete_pavement)、[Grass Ground](https://polyhaven.com/a/grass_ground)、[Rock Wall 06](https://polyhaven.com/a/rock_wall_06) 和 [Seaside Rock](https://polyhaven.com/a/seaside_rock)。
- 標題使用 [Ma Shan Zheng](https://github.com/google/fonts/tree/main/ofl/mashanzheng) 字型子集，授權見 `public/OFL.txt`。Three.js 授權見 `public/THREE-LICENSE.txt`。
