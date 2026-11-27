# 定制电子黑胶唱片机（vinyl-memory）MVP 规格文档

> 版本：v1.0 | 日期：2026-11-26 | 状态：待用户审阅确认  
> 项目目录：`D:\gemini\06_代码与副业项目\vinyl-memory`  
> 拟定交付域名：`vinyl.srzf.asia`（严禁将 `.pages.dev` 作为交付给买家的正式链接）

---

## 0. 核心结论与项目约束

**结论**：构建一个基于 **Vite + React + TypeScript + Cloudflare Pages + Workers KV** 的常青轻付费定制网页产品「定制电子黑胶唱片机」。采用“免费本地试编预览 → 小红书个人售卖自动发 8 位兑换码 → 网页自助核销发布并开放 7 天内限 3 次自助修改”的零人工交付闭环，首版聚焦单一「黑胶唱片机」实体拟物体验，上线新增基础设施成本为 0 元。

### 事实边界声明
- **【明确事实】平台与成本规则**：
  - 小红书「个人售卖」费率 **0.6%** 且免保证金（实名+专业号满 30 天可开），站内严禁导流（留微信/二维码/外链/暗号易触发限流扣分）。
  - Cloudflare Pages 静态资源请求无限免费；Pages Functions 免费版上限 **100,000 次/天**；Workers KV 免费版上限为 **1 GB 总存储 / 100,000 次/天读取 / 1,000 次/天写入 / 1,000 次/天删除 / 1,000 次/天列举**（每日 UTC 00:00 即北京时间 08:00 重置），无需绑卡订阅，超限仅报错拒绝不会产生意外扣费。
  - Cloudflare R2 首次开通需绑定支付方式，因此 MVP 阶段不直接依赖 R2，仅在代码层预留存储适配器接口。
  - 本机未安装独立的 Hallmark 技能文件，视觉设计遵循用户既定审美标准（克制纸品/木纹/金属拟物、大留白、单一强调色、拒绝光滑 AI 感）。
- **【合理推断】商业与工程推论**：
  - 9.9–19.9 元客单价无法承受人工改图改字售后，必须通过“本地预览 + 7 天限 3 次自助修改码 + 3:4 海报本地留存”消除人工客服成本。
  - 小红书个人售卖自动发卡密模式下，首版 MVP 压缩在 1–2 天内完成编码与上线，不会挤占 2027 届秋招、毕业论文（东北大豆水足迹）与 SimaPro 科研主线。
- **【待确认】上线前需人工核对**：
  - 当前 Cloudflare 账号下既有「回忆来信」项目的 KV 空间占用量，决定本产品在 1 GB 免费额度内的真实可用余量。
  - 小红书账号内该类目关键词近期的实时竞品定价与自然流量反馈（需发首批测试笔记验证）。

---

## 1. 产品范围与 YAGNI 裁剪

### 1.1 In Scope（MVP 必做范围）
1. **单物理载体「黑胶唱片机」交互引擎**：
   - 纸质特种封套开箱与抽拉黑胶落盘动效。
   - 手动拨动唱臂落针起播（兼容移动端音频手势限制）。
   - A/B 面翻转交互（A 面声画回忆卡片、B 面私密长信与可选隐藏语音）。
   - 可开关的轻微黑胶底噪（Web Audio 合成，零外部音频资源依赖）。
2. **公开 Demo 展示页（`/`）**：
   - 内置 1 张高质感示例专辑供路人试玩（含预设图、文案与内置配乐）。
   - 支持 `?clean=1` 纯净录屏模式：自动隐藏“制作我的专属唱片”等推广浮层与引导按钮，方便直接手机录屏用于小红书笔记发布。
3. **免费本地试编与预览页（`/create`）**：
   - 无需兑换码即可上传图片、填写文案、录制或上传短语音并实时预览完整动效。
   - 预览态覆盖柔和斜向「试听样片 · PREVIEW」水印，禁用正式分享链接与无水印高清海报导出，且**绝不向服务端发送任何写请求**。
4. **兑换码核销发布与自助售后（`/edit/:slug`）**：
   - 输入 8 位高熵兑换码核销发布，生成不可遍历的随机专属链接 `https://vinyl.srzf.asia/r/<slug>`、二维码与一次性 6 位「作者修改码」。
   - 支持发布后 **7 天内凭作者修改码自助修改最多 3 次**，覆盖换图、改字、调整音频与 B 面密码。
5. **原生 Canvas 2D 海报导出**：
   - 导出 3:4 比例实体感纪念专辑海报（含封套、半露黑胶、封面图、专辑名/日期、专辑访问二维码）。
   - 微信内置浏览器自动弹出全屏 `<img>` 并提示“长按图片保存到相册”；普通浏览器直接触发图片下载。
6. **受保护的管理端接口**：
   - 按需批量生成兑换码（支持导出纯文本 `.txt` 直接粘贴至小红书自动发货）。
   - 紧急下架指定 `slug` 专辑（同步清理媒体数据）。

### 1.2 Out of Scope（MVP 明确砍掉）
1. **复古磁带机双形态**：首版不做双机械形态，避免前端动画工时翻倍；磁带机留作二期独立商品售卖。
2. **用户账号体系与站内支付网关**：无注册/登录、无微信/支付宝直连回调，全走小红书个人售卖自动发码。
3. **网易云音乐 / QQ 音乐外链解析**：国内音乐平台防盗链严格、VIP 曲目常被截断为 30 秒且第三方解析接口极不稳定，坚决不做外链自动解析。
4. **公开作品广场 / 排行榜 / 搜索索引**：所有专辑页默认输出 `<meta name="robots" content="noindex, nofollow" />`，仅凭随机短链访问，规避公开内容池审核与隐私泄露风险。
5. **多轨音频剪辑器**：不支持客户端裁剪波形或混音，仅支持整段上传（限 60 秒 / 1.5 MB）或现场直接录音。

---

## 2. 双端用户旅程与交互细节

### 2.1 收礼者查看页（`/r/:slug`）
1. **封套开箱与落盘**：
   - 首屏居中呈现带微噪点纸纹的方形实体封套（展示主封面、专辑标题、副标题/落款、专属压印编号）。
   - 点击封套或向左/向右滑动封套，黑胶唱片从封套右侧滑出并平稳落入转盘，随后封套优雅退隐至侧边或收起。
2. **手动落针起播（解决移动端音频限制）**：
   - 转盘就绪后，唱臂停留在外侧休止位并给出克制的微弱呼吸提示（如“轻拨唱针开始播放”）。
   - 用户点击或拖动唱臂旋转落针到唱片外圈后，触发播放：唱片开始以 `33 1/3 RPM` 视觉等效的平稳速率匀速旋转（CSS `transform` 硬件加速 60fps），并同时解锁 HTML5 Audio 与 Web Audio 上下文。
   - 若用户设备处于静音/弱网加载中，提供明确的状态微标与重连重试按钮，不静默卡死。
3. **A 面（声画回忆）**：
   - 转盘下方呈现 **1–8 张拍立得样式记忆卡片（推荐 4–8 张）**（支持左右滑动或点击前后切换，每张附带日期标贴与简短手写体/衬线体感言）。
   - 唱片边缘或控制台提供极简物理拨钮：**黑胶底噪开关**（默认开启极低音量底噪，可随时关闭）、**暂停/起针开关**、**翻面按钮（Side A / Side B）**。
4. **B 面（隐藏彩蛋）**：
   - 点击翻面按钮触发 3D 翻面动效进入 Side B（唱片中心标贴切换为 B 面字样与私密标题）。
   - 若定制者设置了 **4 位数字纪念日密码锁**，B 面展示拟物四格数字拨盘解锁界面；输入正确后向服务端校验并解密展示私密长信。未设密码时直接展示长信。
   - 若定制者将自定义语音/音频分配在 B 面，B 面顶部提供独立的语音播放条；点击播放 B 面语音时自动暂停 A 面背景音乐，防止双声道叠加混乱。
5. **音频配额与音轨规则（无歧义定案）**：
   - **内置免版权氛围音乐（6 首）**：托管为静态音频资源（MP3，单首压缩至 300–600 KB，不占用 KV 空间），支持无缝循环：
     1. `warm-guitar`：暖调木吉他（日系告白/日常回忆）
     2. `late-piano`：深夜爵士钢琴（纪念日/情绪向）
     3. `music-box`：复古八音盒（生日/温柔治愈）
     4. `rainy-lofi`：雨夜 Lo-fi（陪伴/异地恋）
     5. `ukulele-breeze`：微风尤克里里（闺蜜/宠物/明快）
     6. `hearth-strings`：壁炉弦乐小品（深情致谢/仪式感）
   - **可选自定义音频（最多 1 段）**：定制者可在「现场录制（最长 60 秒）」或「本地上传音频文件（≤ 1.5 MB、时长建议 ≤ 60 秒，支持 MP3 / M4A / WAV / WebM / OGG）」中任选其一，并指定挂载位置：
     - 挂载为 **「A 面主音轨」**：播放 A 面时直接播放用户上传的歌声/自备音乐，替代内置纯音乐循环。
     - 挂载为 **「B 面隐藏语音」**：A 面仍由所选内置纯音乐领奏，翻至 B 面后出现专属语音卡片供收礼者点击收听。
6. **本地海报留存（`/r/:slug` 与发布完成页通用）**：
   - 点击「生成纪念海报」后，调用纯原生 Canvas 2D 在客户端即时渲染 `1200 × 1600`（3:4 比例）高清 PNG 海报，内容包含：主题底纹、复古封套与半露黑胶唱片合成图、主封面图、专辑标题与日期、一句副标题落款以及指向 `https://vinyl.srzf.asia/r/<slug>` 的二维码。
   - 若 `navigator.userAgent` 命中 `MicroMessenger`（微信内置浏览器），不调用 `a[download]`（微信常拦截静默下载），而是展示全屏海报 `<img>` 与底部半透明提示条「长按图片即可保存至手机相册」；其余现代浏览器直接触发下载并辅以预览兜底。

### 2.2 定制者编辑与自助售后（`/create`、`/edit/:slug`）
1. **防丢失草稿机制**：
   - `/create` 中上传的图片、输入的文字、选中的主题与录制的音频实时存入浏览器 `IndexedDB`。当买家填完一半切去小红书下单/复制兑换码再回到网页时，进度自动恢复。
2. **前端自动压缩与配额限制**：
   - 图片上传时由浏览器 Canvas 自动缩放并重编码：长边不超过 `1200px`，优先导出 `image/webp`（若浏览器不支持 WebP Canvas 编码则回退 `image/jpeg`），质量系数 `0.80–0.82`，单张二进制目标体积 `80–120 KB`，硬上限 `140 KB`（超限则自动二次降采样直至达标）。
   - 配额：封面图 **1 张（必填）** + 回忆卡片照片 **1–8 张（推荐 4–8 张）**，每张卡片附最多 120 字短句；B 面长信最多 2,000 字。
3. **核销发布与交付凭证**：
   - 在预览满意后点击「使用兑换码生成正式唱片」，输入 8 位兑换码（自动忽略空格与连字符、自动转大写）。
   - 核销成功后进入完成页，展示：
     1. 专属访问链接 `https://vinyl.srzf.asia/r/<slug>`（一键复制按钮）。
     2. 访问二维码与无水印 3:4 纪念海报即时生成按钮。
     3. **一次性 6 位「作者修改码」**与明确的强提示：「该修改码仅在当前页面展示一次，请立即截图保存；7 天内凭此码可自助修改内容最多 3 次」。
4. **7 天内限 3 次自助修改（`/edit/:slug`）**：
   - 通过完成页按钮或直接访问 `https://vinyl.srzf.asia/edit/<slug>` 进入修改页，输入 6 位作者修改码即可拉取当前专辑内容至编辑器修改文案、增删/替换照片、切换音乐或重设 B 面密码。
   - 每次成功提交更新消耗 1 次修改额度（初始 `3` 次），超过 7 天（`editExpiresAt`）或剩余次数归零后接口拒绝写入并给出明确只读提示。

---

## 3. 视觉审美与 3 套内置实体主题

### 3.1 设计原则
- **克制实体拟物**：用微妙纸张纤维噪点（SVG `feTurbulence` 或轻量平铺纹理）、柔和多层阴影、纸边折痕与金属拉丝唱臂营造物理质感；留白占比充足，文字排版以清晰衬线体配等宽编号数字为主。
- **单一强调色纪律**：每个主题只允许 1 个高亮功能色（用于封套印章、唱针微标或主按钮），严禁赛博紫蓝渐变、全屏霓虹光晕与大面积毛玻璃。

### 3.2 首版 3 套内置主题
| 主题 ID | 主题名称 | 适用场景 | 材质与配色规范 |
| :--- | :--- | :--- | :--- |
| `walnut` | **胡桃暖木**（Warm Walnut） | 恋爱纪念日、生日主力款 | 深胡桃木纹唱机底座（`#3A2317`）、暖砂纸封套（`#F4EBDD`）、碳黑主字（`#201814`）、**朱砂红印章点缀（`#B93E28`）** |
| `linen` | **奶油松木**（Cream Linen） | 闺蜜回忆、宠物纪念、日常治愈 | 清冷雾白背景（`#F1F5F5`）、浅桦松木底座（`#E3DCCA`）、金属哑灰唱臂、**雾霭灰蓝点缀（`#486B7E`）** |
| `midnight` | **午夜丝绒**（Midnight Studio） | 追星应援、暗调高级专辑感 | 深炭黑拉丝金属面板（`#18181E`）、深灰压纹封套（`#23232B`）、米银文字（`#EAE6DD`）、**香槟金点缀（`#C9A96E`）** |

---

## 4. 技术架构与零成本存储设计

### 4.1 技术栈与工程结构
- **前端**：`Vite` + `React` + `TypeScript` + `Tailwind CSS`
- **后端**：Cloudflare Pages Functions（`/functions/api/[[path]].ts` 或按路由拆分）+ Workers KV 绑定（Binding 名称：`VINYL_KV`）
- **测试**：`Vitest`（核心业务逻辑、加密/校验、状态机与存储适配器单元测试）

### 4.2 四个高内聚模块边界
1. **`TurntableEngine`（`src/engine/turntable/`）**
   - 职责：唱臂旋转角度与阻尼状态机（休止/移动/落针/抬针）、黑胶 60fps 旋转角速度控制、A/B 面 3D 翻转、Web Audio 黑胶底噪生成、HTML5 Audio 手势解锁与异常兜底。
   - 对外契约：接收标准化 `AlbumPlaybackConfig` 与状态回调，不感知网络请求与编辑器草稿逻辑。
2. **`AlbumEditor`（`src/features/editor/`）**
   - 职责：表单校验、浏览器端 Canvas 图片缩放压缩（含循环降质兜底）、MediaRecorder 60 秒语音录制与格式体积校验、`IndexedDB` 草稿读写、试编与正式发布/修改视图复用。
   - 对外契约：产出标准 `AlbumPublishPayload`（已满足体积上限与格式规范），调用 API 层提交。
3. **`PosterRenderer`（`src/engine/poster/`）**
   - 职责：**纯原生 Canvas 2D** 绘制 `1200 × 1600` 海报（加载图片资源、绘制纸纹、半露唱片高光圆环、二维码矩阵、自动换行排版、导出 PNG DataURL/Blob）。
   - 硬性约束：**严禁引入 `html2canvas` 或任何 DOM 截图库**，彻底规避 iOS Safari 跨域、字体丢失与截图模糊问题。
4. **`StorageAdapter` 与 `Pages Functions API`（`functions/lib/storage/`）**
   - 职责：定义抽象接口 `StorageAdapter`（`getCode` / `putCode` / `getAlbum` / `putAlbum` / `deleteAlbum` / `getAudio` / `putAudio` / `deleteAudio`）。
   - MVP 阶段提供 `KvStorageAdapter`；后续若流量超出免费 1 GB 上限，仅需新增 `R2StorageAdapter` 实现媒体二进制分离存储，上层业务路由零改动。

### 4.3 KV 键设计与免费额度预算
- **1. 兑换码键：`code:<NORMALIZED_CODE>`**
  - 编码规则：8 位长度，采用去除易混字符 `0 / O / 1 / I / L` 后的 **31 字符安全字符集**（`23456789ABCDEFGHJKMNPQRSTUVWXYZ`），共 $31^8 \approx 8.53 \times 10^{11}$ 种组合，防止暴力枚举。
  - 展示格式为 `XXXX-XXXX`；后端校验前统一去除空白与连字符并转大写。
  - Value（JSON）：
    ```json
    {
      "status": "unused | used",
      "slug": "可选，已核销时关联的专辑 slug",
      "requestId": "可选，发布请求幂等 ID",
      "createdAt": "ISO8601 字符串",
      "usedAt": "可选，ISO8601 字符串"
    }
    ```
- **2. 专辑聚合键：`album:<slug>`**
  - `slug` 规则：10 位随机安全字符串（采用小写字母与数字去易混字符），不可遍历。
  - Value（JSON）：聚合专辑元数据、主题 ID、标题、副标题、封面 DataURL、1–8 张回忆照片及短句、音频模式（`builtin` | `custom_a` | `custom_b`）及内置曲 ID、B 面长信、可选 B 面 4 位密码加盐 SHA-256 哈希（`sideBPasscodeSalt` + `sideBPasscodeHash`）、修改码加盐 SHA-256 哈希（`editTokenSalt` + `editTokenHash`）、`editsRemaining`（初始 `3`）、`editExpiresAt`（创建时间 + 7 天）、`createdAt`、`updatedAt`。
  - **体积硬上限**：服务端强制校验 `album:<slug>` 序列化 UTF-8 字节数 **≤ 1.8 MB**（9 张图经客户端压缩至单张 ≤ 120 KB、DataURL 膨胀约 1.33 倍后总体积约 1.1–1.55 MB，为文本与元数据留足安全余量）。
- **3. 自定义音频键：`audio:<slug>`（可选，仅用户上传/录制自定义音频时写入）**
  - Value：原始音频二进制 `ArrayBuffer`，硬上限 **≤ 1.5 MB**。
  - KV Metadata：`{ "contentType": "audio/mpeg", "byteLength": 842100 }`。

- **空间与写入配额核算（【合理推断】）**：
  - 每次成功发布仅消耗 **2 次**（无自定义音频）或 **3 次**（有自定义音频）KV 写入。
  - 按 1,000 次/天账号共享写入配额计，即使日销 200 单外加 100 个新码生成，也仅占当日写入限额的 50%–70%。
  - 单笔空间占用：无自定义音频约 **0.8–1.6 MB**，含自定义音频约 **1.5–3.1 MB**。在 1 GB（1,024 MB）账号共享免费空间下，扣除既有项目占用后仍可平稳支撑冷启动阶段的数百笔订单。
  - **防打爆风控**：管理端单次批量生成兑换码接口硬性限制 `count <= 100`，防止误操作一次性写入过千条码耗尽当天 KV 写入额度从而影响同账号下的「回忆来信」。

---

## 5. API 接口契约与错误处理

### 5.1 幂等与安全机制设计
1. **发布接口 `requestId` 幂等与修改码确定性派生**：
   - 前端进入发布提交时生成一次性 UUID `requestId`，网络超时重试时沿用同一个 `requestId`。
   - 服务端核销成功时，使用 `HMAC-SHA256(ADMIN_SECRET, slug + ":" + requestId)` 的摘要字节映射为确定性 **6 位安全字符集「作者修改码」** `editToken`（仅将随机盐 `editTokenSalt` 与加盐后的 `editTokenHash` 存入 `album:<slug>`，不落盘明文 `editToken`）。
   - 若请求超时但首次执行已在服务端落盘，客户端以相同的 `(code, requestId)` 重试时：服务端检测到 `code:<CODE>` 状态为 `used` 且 `existing.requestId === requestId`，核验对应 `album:<slug>` 存在且 `editsRemaining === 3`（尚未发生后续修改），即可在内存重新派生出同一明文 `editToken` 并返回 `{ slug, editToken, editExpiresAt, editsRemaining, idempotent: true }`，彻底避免弱网超时导致买家“码已核销却没拿到链接和修改码”的售后故障。
2. **B 面密码锁防抓包泄漏机制**：
   - 公开接口 `GET /api/album/:slug` 在 `hasSideBPasscode === true` 时，**绝对不下发 `sideB.letter` 原文**（返回 `null`），仅当调用 `POST /api/album/:slug/unlock` 校验 4 位密码哈希通过后，才返回明文 `sideB.letter`。

### 5.2 接口明细表
| 方法与路径 | 鉴权方式 | 核心输入 | 核心输出（2xx） |
| :--- | :--- | :--- | :--- |
| `POST /api/publish` | 有效 `code` | `{ code, requestId, album: AlbumInput }` + 可选 `audio`（Base64 或 `multipart/form-data`） | `{ slug, url, editToken, editExpiresAt, editsRemaining, idempotent }` |
| `GET /api/album/:slug` | 公开（不可遍历 `slug`） | 路径参数 `slug` | 脱敏专辑数据（无 hash 字段；若设密码则 `sideB.letter = null`、`hasSideBPasscode = true`） |
| `POST /api/album/:slug/unlock` | 4 位数字密码 | `{ passcode: "1234" }` | `{ letter: string }`（带 `Cache-Control: no-store`） |
| `GET /api/audio/:slug` | 公开（不可遍历 `slug`） | 路径参数 `slug`、可选 `Range` 请求头 | 音频二进制流（`200` 或 `206 Partial Content`，正确 `Content-Type` 与 `Accept-Ranges: bytes`） |
| `POST /api/album/:slug/edit-session` | 6 位 `editToken` | `{ editToken }` | 完整可编辑专辑草稿（含明文 `sideB.letter`）、`editsRemaining`、`editExpiresAt`（带 `Cache-Control: no-store`） |
| `PUT /api/album/:slug` | 6 位 `editToken` | `{ editToken, album: AlbumInput, audioAction?: "keep" \| "replace" \| "remove", audio? }` | `{ slug, editsRemaining, editExpiresAt, updatedAt }` |
| `POST /api/admin/codes` | `Authorization: Bearer <ADMIN_SECRET>`（常量时间比对） | `{ count: 1..100, format?: "json" \| "txt" }` | JSON 数组或纯文本换行格式 `XXXX-XXXX`（用于直接导入小红书自动发货） |
| `POST /api/admin/passphrase` | `Authorization: Bearer <ADMIN_SECRET>`（常量时间比对） | `{ passphrase, dailyLimit?: 1..500, enabled?: boolean }` | 设置/轮换/停用限时通用口令（适配小红书个人售卖固定文本发货，超每日限额返回 `429`） |
| `DELETE /api/admin/album/:slug` | `Authorization: Bearer <ADMIN_SECRET>`（常量时间比对） | 路径参数 `slug` | `{ deleted: true, slug }`（同步删除 `album:<slug>` 与 `audio:<slug>`，保留对应码的 `used` 状态防复用） |

### 5.3 边缘缓存策略（降低 KV 读取消耗）
- `GET /api/album/:slug`：7 天编辑期内返回 `Cache-Control: public, max-age=300, stale-while-revalidate=86400`；`PUT /api/album/:slug` 更新后主动提醒用户可能存在最多 5 分钟缓存或前端带 `?v=<timestamp>` 跳缓存预览；超过 `editExpiresAt` 后返回 `Cache-Control: public, max-age=86400, stale-while-revalidate=604800`。
- `GET /api/audio/:slug`：返回 `Cache-Control: public, max-age=3600, stale-while-revalidate=86400`；仅在编辑期发生替换音频时在专辑元数据记录 `audioVersion` 拼作 `/api/audio/:slug?v=<audioVersion>`，实现无痛缓存失效。
- **提示**：Cloudflare CDN 对标准 `206` 范围请求的缓存行为依赖文件体积与响应头一致性，需在实机 Safari 上核验音频流播放不报错。

### 5.4 统一错误码与前端降级处理
| 错误码 | HTTP 状态 | 触发条件 | 前端中文提示与降级行为 |
| :--- | :--- | :--- | :--- |
| `INVALID_CODE` | `400` | 兑换码格式错误或不存在 | 提示“兑换码无效，请核对小红书订单发卡内容（注意不含数字 0 和 1）” |
| `CODE_ALREADY_USED` | `409` | 兑换码已被其他 `requestId` 核销 | 提示“该兑换码已被使用，如需重发链接请联系卖家核对订单” |
| `PAYLOAD_TOO_LARGE` | `413` | `album` JSON 超 1.8 MB 或 `audio` 超 1.5 MB | 提示“照片或音频体积超出限制，请减少照片张数或压缩音频后重试” |
| `INVALID_MEDIA_TYPE` | `415` | 图片或音频 MIME/魔数不在白名单内 | 提示“不支持该媒体格式，图片请选 JPG/PNG/WebP，音频请选 MP3/M4A/WAV/WebM/OGG” |
| `ALBUM_NOT_FOUND` | `404` | `slug` 不存在或已被管理员下架 | 展示克制的实体风空白唱片归档页，提示“该唱片不存在或已下架”，附带按钮前往 `/` 体验 Demo |
| `PASSCODE_INCORRECT` | `403` | B 面 4 位数字解锁密码错误 | 密码拨盘轻抖动，提示“纪念日密码不正确，请重试” |
| `EDIT_UNAUTHORIZED` | `401` | 6 位作者修改码校验失败或管理密钥错误 | 提示“修改码不正确，请核对发布成功页保存的 6 位修改码” |
| `EDIT_EXPIRED` | `403` | 当前时间晚于 `editExpiresAt`（发布满 7 天） | 锁定编辑表单，提示“已超过发布后 7 天自助修改期，当前内容已永久封存” |
| `NO_EDITS_LEFT` | `403` | `editsRemaining <= 0`（已修改满 3 次） | 锁定编辑表单，提示“3 次自助修改机会已全部用完” |
| `RATE_LIMITED` | `429` | 触发 Cloudflare WAF 或接口限流保护 | 提示“操作过于频繁，请稍候几十秒再试” |
| `INTERNAL_ERROR` | `500` | KV 读写异常或未预期服务端故障（含 KV 当日限额触顶） | 提示“服务暂时繁忙，请保留当前草稿稍后再试（草稿已自动保存在本地）” |

**前端媒体降级**：若收礼者设备对用户自定义音频解码失败（如某些安卓冷门录音编码在 iOS 不兼容），界面在音频区温和提示“当前语音格式在当前浏览器暂不兼容，已为您切换内置伴奏”，不阻断整张专辑的浏览与翻面。

---

## 6. 测试策略与上线验收清单

### 6.1 自动化测试与静态检查（Vitest + TypeScript）
1. **兑换码工具测试**：校验生成码仅包含 31 个安全字符（绝不出现 `0/O/1/I/L`），格式化与大小写/连字符归一化解析正确。
2. **发布与幂等状态机测试**：Mock `StorageAdapter` 测试 `unused -> used` 流转；相同 `(code, requestId)` 重试返回相同 `slug` 与 `editToken`；不同 `requestId` 重复核销返回 `CODE_ALREADY_USED`；服务端模拟写入失败时不标码为 `used`。
3. **自助修改边界测试**：测试错误 `editToken` 返回 `EDIT_UNAUTHORIZED`；连续 3 次修改后第 4 次返回 `NO_EDITS_LEFT`；超过 7 天返回 `EDIT_EXPIRED`。
4. **B 面安全测试**：`hasSideBPasscode === true` 时 `GET /api/album/:slug` 断言不包含 `sideB.letter`；错误密码返回 `PASSCODE_INCORRECT`；正确密码返回长信正文。
5. **载荷校验测试**：超 8 张回忆照、超 1.8 MB 专辑 JSON、超 1.5 MB 音频或非法 MIME 类型全部被后端准确拦截并返回对应错误码。
6. **编译构建检查**：`npx tsc --noEmit`、`npm test`、`npm run build` 均零错误通过。

### 6.2 双端无缓存实测验收清单（上线前必跑）
1. **桌面端无痕浏览器**：
   - 打开 `https://vinyl.srzf.asia/?clean=1` 确认演示顺滑且无遮挡推广按钮，适合录屏。
   - 在 `/create` 上传 8 张高清手机图并录音 10 秒 → 验证浏览器自动压缩、预览态带「试听样片」水印且 Cloudflare KV 后台无写入记录。
   - 使用管理接口生成的测试码发布 → 核对返回链接与 6 位修改码 → 在 `/edit/:slug` 修改 1 次并验证生效 → 导出 3:4 海报核对二维码可扫、文字清晰无错位。
2. **移动端真机无缓存实测（微信内置浏览器 + 系统 Safari/Chrome）**：
   - 微信内直接点开 `https://vinyl.srzf.asia/r/<slug>` 测首屏加载速度与抽拉唱片手感。
   - 实测手动拨唱针后：**内置音乐**与**自定义自录语音**均可正常出声，B 面语音播放时 A 面伴奏自动暂停。
   - 实测 B 面 4 位密码锁解锁流程。
   - 实测微信内点击「生成纪念海报」后全屏图正常渲染，长按保存至相册清晰无裁切。

### 6.3 上线前运维核对清单（【待确认】与手动操作项）
1. **KV 存量空间体检**：登录 Cloudflare Dashboard → Workers & Pages → KV，确认既有「回忆来信」占用空间及 1 GB 免费总额剩余量。
2. **Pages 项目与环境变量配置**：
   - 创建 Cloudflare Pages 项目并绑定自定义域名 `vinyl.srzf.asia`。
   - 创建独立 KV Namespace 并绑定至环境变量 `VINYL_KV`。
   - 在 Production 环境变量设置高强度随机密钥 `ADMIN_SECRET`（绝不提交进 Git 仓库）。
3. **免费安全防护**：在 Cloudflare `srzf.asia` 域名下配置免费版 WAF Rate Limiting 规则，限制单 IP 对 `/api/publish`、`/api/album/*/unlock` 与 `/api/admin/*` 的高频暴力请求。
4. **小红书自动发货准备**：调用 `POST /api/admin/codes`（每次 `count=50`）导出 `.txt` 卡密并填入小红书个人售卖自动发货列表；使用 `?clean=1` 录制 1 条 3–5 秒「抽封套 → 落唱针 → 听歌翻面」竖屏封面视频发首篇测试笔记。
