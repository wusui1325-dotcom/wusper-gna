# WUSPER GNA — Grand Neo-City Auto

> 開放世界都市沙盒網頁遊戲（類 GTA 玩法） · Open-World Urban Sandbox Web Game  
> 線上體驗：**[https://gna.wusper.com](https://gna.wusper.com)**

## 專案定位

**WUSPER GNA** 是基於原生 **Three.js + ES Modules** 打造的次世代瀏覽器開放都市遊戲，部署於 **Cloudflare Pages**，以模組化架構分階段高品質迭代開發，最終涵蓋完整的主菜單、開始畫面、主線劇情、支線任務、日常運行系統、多槽位存檔、第三人稱角色操控、載具物理與完整系統設置。

## 當前進度：Phase 1 — 核心引擎框架與實車駕駛原型

- **開始畫面（Start Screen）**：實時 3D 渲染海岸廣場、電影級環繞運鏡與環境反射
- **完整主菜單（Main Menu）**：繼續遊戲、新遊戲／自由試駕、多槽位存檔管理、3D 車庫塗裝預覽、任務中心藍圖、完整系統設置
- **車輛系統（Tesla Model 3）**：載入高精度 `.glb` 車模，獨立前輪轉向樞軸與四輪滾動物理、動態車頭燈與煞車尾燈發光控制、車身烤漆即時切換、GTA 風格街機擬真操控（加速、煞車、手煞甩尾、車身俯仰與側傾）
- **測試街區（Neo Harbor Pier）**：海濱大道、市中心建築群、夜間路燈、環島與特技跳台、即時雷達小地圖
- **底層框架**：事件匯流排（`EventBus`）、狀態機（`GameState`）、多槽位存檔含 JSON 匯入匯出（`SaveManager`）、即時畫質與音效設定（`SettingsManager`）、Web Audio 程式化音效引擎（`AudioEngine`）

## 操作說明

| 按鍵 | 功能 |
| --- | --- |
| `W / S` 或 `↑ / ↓` | 油門前進 / 煞車倒車 |
| `A / D` 或 `← / →` | 左右轉向 |
| `Space` | 手煞車 / 甩尾 |
| `Shift` | 電動渦輪加速（Boost） |
| `L` | 切換車頭燈 |
| `C` | 切換攝影機視角（跟隨 / 引擎蓋 / 電影） |
| `T` | 快速切換時段（清晨 / 正午 / 黃昏 / 午夜） |
| `R` | 重置車輛位置 |
| `ESC` | 暫停菜單 / 存檔 / 設置 |

## 目錄架構

```text
wusper-gna/
├── index.html                   # 入口頁與 Three.js Import Map
├── assets/models/               # 3D 模型資產（含 tesla_model_3.glb）
├── styles/main.css              # Neo-City UI 設計系統
└── src/
    ├── main.js                  # 啟動器
    ├── core/                    # 引擎核心（狀態機、事件匯流排、存檔、設定、輸入、音效）
    ├── world/                   # 3D 渲染管線與都市區塊
    ├── entities/                # 車輛物理與控制器（未來擴展角色控制器）
    ├── systems/                 # 任務註冊框架、小地圖雷達
    └── ui/                      # 啟動畫面、主菜單、HUD、暫停菜單
```

完整 6 階段開發藍圖請參閱 [`ROADMAP.md`](./ROADMAP.md)。

## 授權

MIT License
