# MusicRoom｜技术方案与架构设计（TECHNICAL_PLAN v2）

> **最后更新：** 2026-12-06（同步 v2 纸质全谱 + 通用 MusicXML/MXL 解析架构）

---

## 1. 核心架构升级点

在保留 BSD-3-Clause `opensheetmusicdisplay` + React 19 + TypeScript + Web Audio API 技术底座的基础上，v2 进行以下关键升级：

1. **通用 MusicXML / MXL（ZIP 压缩格式）全谱解析器（`src/engine/musicXmlParser.ts`）**：
   - 使用浏览器原生 `DOMParser` 解析 MusicXML，并复用 OSMD 已携带的 `jszip` 解压 `.mxl` 压缩乐谱包。
   - 自动遍历 `<part>` / `<measure>` / `<note>`，按 `<divisions>` 与 `<backup>`/`<forward>` 精确还原每个音符的绝对拍位（`beatStart`）、时值（`durationBeats`）、音高（MIDI）与声部归属（`staff` / `voice`）。
   - 自动抽取：
     - **主旋律练习层（`targetNotes`）**：优先选取高音谱表（Staff 1）最高声部的实音音符（同一拍若有和弦，自动选取最高音符作为旋律单音），让任意真实双行钢琴全谱都能直接用单指/简单键跟弹。
     - **伴奏和声事件表（`accompanimentByNoteId` / `beatAccompaniment`）**：收集同一拍位下的低音谱表（Staff 2）及非旋律和弦内音，在用户弹对主旋律音符时自动同步触发柔和低音量伴奏和声！
2. **自动音区适配引擎（`computeAdaptiveOctave`）**：
   - 给定当前 `targetMidi` 与当前 `baseOctave`，优先保持当前八度；若 `targetMidi` 超出 `[baseMidi, baseMidi + 12]` 跨度，自动计算最接近且让音符落在舒适白键区间的目标 `baseOctave`（如优先使其落在 C..C′ 范围内），无须初学用户手动中断演奏按 `↑/↓`。
3. **沉浸式 A4 纸质全谱渲染（`ScoreStage.tsx`）**：
   - 外层采用温暖书桌底色（`#ebe6dc`），中央为标准 A4 纸张比例容器（`max-width: 860px`，纯白纸面 `#fffefb` 与真实纸页阴影）。
   - OSMD 使用完整多行自动折行排版（`pageFormat` / 自然容器宽度自适应多系统），彻底去除所有 `.teaching-hotspot` 虚线框与漂浮标签，改为直接对 SVG 内的 `.vf-stavenote`、`.vf-clef`、`.vf-timesig`、`.vf-keysignature`、`<text>` 绑定透明 `cursor: pointer` 点击事件，保持印刷级纸面 100% 纯净。
   - 当音符在多行纸质全谱中向下推进时，页面自动平滑滚动使当前小节/行保持在舒适阅读视野中。
4. **本地个人乐谱持久化（`src/engine/scoreStorage.ts`）**：
   - 使用 `localStorage`（带安全容错）记住用户自己导入的《Call of Silence》或其他 `.musicxml` / `.mxl` 文件及标题，刷新页面后直接打开该乐谱，同时提供一键切换回内置原创 CC0 全谱的入口。
5. **温和节拍等待引擎（`practiceEngine.ts` v2）**：
   - 萌宠在当前待弹音符上方以恒定乐曲 BPM（支持 `0.5× ~ 1.0×`）上下轻轻弹跳打拍子，等待用户按下正确按键（不再因超时强制判错重启）。
   - 按错音符时，触发柔和错误提示并在短暂缓冲后整曲重置回第 1 小节第 1 拍。
   - 同时支持“自动示范听一遍（Preview Listen）”模式：用户可先点击悬浮胶囊里的“先听一遍”，观看萌宠沿全谱跳动并聆听完整旋律 + 伴奏。
