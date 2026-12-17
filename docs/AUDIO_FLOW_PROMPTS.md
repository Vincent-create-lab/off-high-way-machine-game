# Google Flow & Flow Music Audio Generation Prompts (30 Target Assets)

本清单供 `@flow-producer` 使用 **Google Flow (Veo 原生音轨)** 与 **Flow Music (Lyria 3.5)** 生成游戏全部 30 个核心音频资产。
生成下载后的原始文件（`.mp4` / `.wav` / `.mp3` / `.m4a`）放入 `assets/raw-audio/`，然后运行：

```bash
node scripts/process-flow-audio.mjs
```

脚本会自动完成：`/usr/bin/afconvert` 解码、纯 Node 16-bit PCM DSP（去直流、按 `crops.json` 裁剪、静音修剪、等功率无缝循环交叉淡化、RMS 响度归一、软限幅）、AAC `.m4a` 编码输出至 `public/audio/{engine,sfx,amb,bgm}/<id>.m4a`，并用 `/usr/bin/afinfo` 校验后更新 `public/audio/manifest.json`。

---

## 0. 省点数技巧：合集 Clip + `crops.json` 一次切分多条短 SFX

18 条短音效如果逐条生成会消耗大量 Flow 点数。建议把同风格短音效合并生成 **3–4 条合集视频/音频**（在 Prompt 中明确要求每个声音之间间隔 1–1.5 秒完全静音），再用 `assets/raw-audio/crops.json` 精准切分！

`assets/raw-audio/crops.json` 示例：

```json
{
  "col-light": { "source": "collisions-pack.mp4", "start": 0.2, "end": 1.1 },
  "col-medium": { "source": "collisions-pack.mp4", "start": 2.0, "end": 3.2 },
  "col-heavy": { "source": "collisions-pack.mp4", "start": 4.1, "end": 5.8 },
  "prop-crash": { "source": "collisions-pack.mp4", "start": 6.4, "end": 7.9 },
  "click": { "source": "ui-chimes-pack.mp4", "start": 0.1, "end": 0.6 },
  "toggle": { "source": "ui-chimes-pack.mp4", "start": 1.4, "end": 2.1 },
  "dispatch": { "source": "ui-chimes-pack.mp4", "start": 3.0, "end": 3.9 },
  "card": { "source": "ui-chimes-pack.mp4", "start": 4.8, "end": 5.8 },
  "fanfare": { "source": "ui-chimes-pack.mp4", "start": 6.5, "end": 8.0 }
}
```

> 若某个资产在 `assets/raw-audio/` 已有同名文件（如 `horn-truck.mp4`），则无需写进 `crops.json`，脚本会自动识别。

---

## 1. P0 优先级（8 项：2 喇叭 + 4 引擎 + 2 BGM）

### 1.1 双音色喇叭（Veo 原生音轨 · 2 项）

| Asset ID | 建议 raw 文件名 | 输出目标 | 规格 |
| :--- | :--- | :--- | :--- |
| `horn-truck` | `horn-truck.mp4` | `public/audio/sfx/horn-truck.m4a` | Mono · 64kbps · -11dBFS · 去首尾静音 |
| `horn-mach` | `horn-mach.mp4` | `public/audio/sfx/horn-mach.m4a` | Mono · 64kbps · -11dBFS · 去首尾静音 |

- **`horn-truck`**（重型工程卡车双音气喇叭，供垃圾车 `gar` / 搅拌车 `mix` / 运沙车 `dmp`）：
  > **Veo Prompt:** Close-up daytime recording of a heavy-duty construction dump truck dual-tone pneumatic air horn sounding a bold, resonant two-note blast outdoors, crisp brassy low-mid warmth, clean tail decay, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.

- **`horn-mach`**（重型履带/工程机械清脆电喇叭，供挖掘机 `exc` / 装载机 `loa` / 钻机 `drl` / 压路机 `rol` / 起重机 `crn`）：
  > **Veo Prompt:** Close-up daytime recording of a yellow construction excavator electric disc horn giving a crisp, punchy double-beep alert outdoors, bright mid-frequency focus, clean isolated foley, no background music, no talking, no human speech, steady acoustic perspective.

---

### 1.2 机械引擎无缝循环（Veo 原生音轨 · 4 项）

| Asset ID | 建议 raw 文件名 | 适用机型 | 输出目标 | 规格 |
| :--- | :--- | :--- | :--- | :--- |
| `engine-tracked` | `engine-tracked.mp4` | 挖掘机 `exc` / 钻机 `drl` | `public/audio/engine/engine-tracked.m4a` | Mono · 64kbps · Loop xfade 0.45s · -20dBFS |
| `engine-loader` | `engine-loader.mp4` | 装载机 `loa` / 压路机 `rol` | `public/audio/engine/engine-loader.m4a` | Mono · 64kbps · Loop xfade 0.45s · -20dBFS |
| `engine-truck` | `engine-truck.mp4` | 垃圾车 `gar` / 搅拌车 `mix` / 运沙车 `dmp` | `public/audio/engine/engine-truck.m4a` | Mono · 64kbps · Loop xfade 0.45s · -20dBFS |
| `engine-crane` | `engine-crane.mp4` | 汽车吊 `crn` | `public/audio/engine/engine-crane.m4a` | Mono · 64kbps · Loop xfade 0.45s · -20dBFS |

- **`engine-tracked`**：
  > **Veo Prompt:** Steady medium-RPM diesel engine idle and light hydraulic hum of a tracked crawler excavator at an open construction site, deep mechanical chug with smooth rhythmic consistency, steady continuous uninterrupted sound for seamless looping, no sudden revs, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.

- **`engine-loader`**：
  > **Veo Prompt:** Steady medium-RPM turbocharged diesel engine purr of a wheeled front-end loader and vibratory roller working smoothly, warm mechanical rumble and subtle hydraulic pump whine, steady continuous uninterrupted sound for seamless looping, no sudden horn or crash, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.

- **`engine-truck`**：
  > **Veo Prompt:** Steady low-RPM heavy commercial diesel truck engine idling and cruising smoothly at constant speed, deep balanced inline-six diesel rumble without gear shifts or air brakes, steady continuous uninterrupted sound for seamless looping, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.

- **`engine-crane`**：
  > **Veo Prompt:** Steady high-torque mobile crane diesel engine running alongside a smooth electric-hydraulic winch motor hum, clean controlled industrial mechanical texture, steady continuous uninterrupted sound for seamless looping, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.

---

### 1.3 背景音乐 BGM（Flow Music / Lyria 3.5 · 2 项）

> **重要混音要求**：阳光皮克斯（Pixar）工程科普 / 轻工业器乐感，编曲以**原声木吉他、马林巴木琴、轻柔电钢（Rhodes/Wurlitzer）、拨弦贝斯**为主，**避开过重 140Hz 以下超低频（sub-bass）**，确保游戏中真实柴油机与施工低频清晰可辨。

| Asset ID | 建议 raw 文件名 | 场景 | 输出目标 | 规格 |
| :--- | :--- | :--- | :--- | :--- |
| `bgm-overview` | `bgm-overview.mp4` | 沙盘总览态 | `public/audio/bgm/bgm-overview.m4a` | Stereo · 96kbps · Loop xfade 1.2s · -18dBFS |
| `bgm-operating` | `bgm-operating.mp4` | 玩家驾驶操作态 | `public/audio/bgm/bgm-operating.m4a` | Stereo · 96kbps · Loop xfade 1.2s · -18dBFS |

- **`bgm-overview`**（沙盘总览 · 舒缓好奇）：
  > **Lyria 3.5 Prompt:** Sunny Pixar-inspired light-industrial educational instrumental background music, 72 BPM, warm fingerpicked acoustic guitar, bright marimba melody, gentle Rhodes electric piano chords, light upright pizzicato bass, optimistic daytime engineering sandbox mood, clean airy mix with restrained low-end and no heavy sub-bass below 140Hz so diesel engines stay clear, instrumental only, no vocals, no lyrics, steady tempo for seamless looping.

- **`bgm-operating`**（玩家驾驶 · 轻快专注）：
  > **Lyria 3.5 Prompt:** Upbeat sunny Pixar-inspired light-industrial instrumental groove, 98 BPM, rhythmic acoustic guitar strums, playful syncopated marimba and vibraphone patterns, crisp light brush snare and shaker, bouncy electric piano, cheerful focused daytime construction momentum, clean balanced mix with restrained sub-bass below 140Hz so heavy machinery engines remain crisp, instrumental only, no vocals, no lyrics, steady groove for seamless looping.

---

## 2. P1 优先级（22 项：4 环境音 + 18 作业/碰撞/设施/UI SFX）

### 2.1 天气与城市环境音循环（Veo 原生音轨 · 4 项）

| Asset ID | 建议 raw 文件名 | 输出目标 | 规格 |
| :--- | :--- | :--- | :--- |
| `amb-sunny` | `amb-sunny.mp4` | `public/audio/amb/amb-sunny.m4a` | Stereo · 64kbps · Loop xfade 0.8s · -24dBFS |
| `amb-rain` | `amb-rain.mp4` | `public/audio/amb/amb-rain.m4a` | Stereo · 64kbps · Loop xfade 0.8s · -24dBFS |
| `amb-dust` | `amb-dust.mp4` | `public/audio/amb/amb-dust.m4a` | Stereo · 64kbps · Loop xfade 0.8s · -24dBFS |
| `amb-traffic` | `amb-traffic.mp4` | `public/audio/amb/amb-traffic.m4a` | Stereo · 64kbps · Loop xfade 0.8s · -24dBFS |

- **`amb-sunny`**（晴天微风 + 远景真实鸟鸣）：
  > **Veo Prompt:** Peaceful bright daytime outdoor park-edge construction ambiance, gentle warm breeze through leaves and natural distant songbird chirps, airy spacious stereo field, steady continuous uninterrupted sound for seamless looping, no machinery, no music, no talking, no human speech.

- **`amb-rain`**：
  > **Veo Prompt:** Steady moderate outdoor rainfall pattering evenly on hard asphalt, packed dirt, and distant sheet metal roofs, natural broad rain texture without sudden thunderclaps, steady continuous uninterrupted sound for seamless looping, no music, no talking, no human speech.

- **`amb-dust`**：
  > **Veo Prompt:** Dry gusty open-site wind blowing across bare soil and fine sand, warm dusty air whoosh with subtle grit texture, steady continuous uninterrupted sound for seamless looping, no music, no talking, no human speech.

- **`amb-traffic`**：
  > **Veo Prompt:** Distant calm daytime city street ambiance, soft faraway tire hum and light urban air flow from an avenue 80 meters away, no close honks or sirens, steady continuous uninterrupted sound for seamless looping, no music, no talking, no human speech.

---

### 2.2 作业与机械动作 SFX（Veo 原生音轨 · 5 项）

| Asset ID | 建议 raw 文件名 | 输出目标 | 规格 |
| :--- | :--- | :--- | :--- |
| `dig` | `dig.mp4` | `public/audio/sfx/dig.m4a` | Mono · 64kbps · Trim silence · -14dBFS |
| `dump` | `dump.mp4` | `public/audio/sfx/dump.m4a` | Mono · 64kbps · Trim silence · -14dBFS |
| `pack` | `pack.mp4` | `public/audio/sfx/pack.m4a` | Mono · 64kbps · Trim silence · -14dBFS |
| `clank` | `clank.mp4` | `public/audio/sfx/clank.m4a` | Mono · 64kbps · Trim silence · -14dBFS |
| `thud` | `thud.mp4` | `public/audio/sfx/thud.m4a` | Mono · 64kbps · Trim silence · -14dBFS |

- **`dig`**：
  > **Veo Prompt:** Steel excavator bucket teeth scraping and scooping deep into compacted soil and gravel, crisp earth tearing and hydraulic cylinder hiss, short 1-second impact foley, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.

- **`dump`**：
  > **Veo Prompt:** Heavy load of loose sand and gravel cascading down a steel dump truck bed onto a dirt pile, rich granular whoosh and rumble, 1.5-second sound, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.

- **`pack`**：
  > **Veo Prompt:** Garbage compactor truck hydraulic ram pushing and crushing cardboard and construction debris inside a steel hopper, pressurized hydraulic groan and crunch, 1.5-second foley, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.

- **`clank`**：
  > **Veo Prompt:** Crisp single heavy steel-on-steel latch clank as an excavator bucket or crane hook locks into place, short metallic ring, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.

- **`thud`**：
  > **Veo Prompt:** Heavy steel beam or stone slab landing solidly onto packed earth with a deep muted low-end thud, short 0.8-second impact, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.

> **合集省点 Prompt（`work-sfx-pack.mp4`）**：
> `Isolated construction foley sound sequence separated by 1.5 seconds of complete silence: first an excavator bucket digging into dirt, silence, then gravel dumping off a steel chute, silence, then a hydraulic compactor crushing debris, silence, then a crisp steel hook clank, silence, then a heavy damped ground thud. No background music, no talking, no human speech, clean isolated foley.`

---

### 2.3 碰撞与破坏 SFX（Veo 原生音轨 · 6 项）

| Asset ID | 建议 raw 文件名 | 输出目标 | 规格 |
| :--- | :--- | :--- | :--- |
| `col-light` | `col-light.mp4` | `public/audio/sfx/col-light.m4a` | Mono · 64kbps · Trim silence · -14dBFS |
| `col-medium` | `col-medium.mp4` | `public/audio/sfx/col-medium.m4a` | Mono · 64kbps · Trim silence · -14dBFS |
| `col-heavy` | `col-heavy.mp4` | `public/audio/sfx/col-heavy.m4a` | Mono · 64kbps · Trim silence · -14dBFS |
| `prop-crash` | `prop-crash.mp4` | `public/audio/sfx/prop-crash.m4a` | Mono · 64kbps · Trim silence · -14dBFS |
| `car-alarm` | `car-alarm.mp4` | `public/audio/sfx/car-alarm.m4a` | Mono · 64kbps · Trim silence · -14dBFS |
| `spark` | `spark.mp4` | `public/audio/sfx/spark.m4a` | Mono · 64kbps · Trim silence · -14dBFS |

- **`col-light`**：
  > **Veo Prompt:** Light bumper-to-bumper metal tap between two slow-moving vehicles, brief dull metallic knock, no glass breaking, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.
- **`col-medium`**：
  > **Veo Prompt:** Medium vehicle sheet-metal fender crunch impact with brief steel rattle, solid 0.8-second collision foley, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.
- **`col-heavy`**：
  > **Veo Prompt:** Heavy industrial steel vehicle crash impact, deep resonant metal slam and chassis shudder, 1.2-second punchy foley, no explosion, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.
- **`prop-crash`**：
  > **Veo Prompt:** Wooden construction barricade, plastic traffic cone, and metal signpost snapping and clattering onto asphalt after being knocked over, crisp debris scatter, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.
- **`car-alarm`**：
  > **Veo Prompt:** Standard urban parked car anti-theft horn alarm chirping three crisp rhythmic pulses ("beep-beep-beep") outdoors, clean urban foley, no background music, no talking, no human speech, steady acoustic perspective.
- **`spark`**：
  > **Veo Prompt:** Short sharp electrical arc zap and bright crackle from a knocked-over street utility pole wire, 0.6-second crisp static spark, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.

> **合集省点 Prompt（`collisions-pack.mp4`）**：
> `Four distinct vehicle collision foley sounds separated by 1.5 seconds of complete silence: first a light metal tap, silence, second a medium fender crunch, silence, third a heavy steel chassis slam, silence, fourth a wooden barricade and metal sign shattering onto pavement. No background music, no talking, no human speech, clean isolated foley.`

---

### 2.4 机械安全/系统警示 SFX（Veo 原生音轨 · 2 项）

| Asset ID | 建议 raw 文件名 | 输出目标 | 规格 |
| :--- | :--- | :--- | :--- |
| `backup-beep` | `backup-beep.mp4` | `public/audio/sfx/backup-beep.m4a` | Mono · 64kbps · Trim silence · -14dBFS |
| `steam-release` | `steam-release.mp4` | `public/audio/sfx/steam-release.m4a` | Mono · 64kbps · Trim silence · -14dBFS |

- **`backup-beep`**：
  > **Veo Prompt:** Single clean pulse of a construction loader reverse warning beeper (~1kHz crisp square-tone beep outdoors), 0.3-second pulse, no engine noise, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.
- **`steam-release`**：
  > **Veo Prompt:** Hydraulic relief valve releasing pressurized steam and hot air with a crisp high-pressure hiss tapering off over 1.2 seconds, no background music, no talking, no human speech, clean isolated foley, steady acoustic perspective.

---

### 2.5 UI 与交互反馈 SFX（Veo / Lyria 乐器独奏 · 5 项）

> 提示：UI 音效推荐用清脆温暖的木琴（marimba）、钢片琴（celesta）、机械微动开关，与阳光皮克斯氛围一致，可合并为一条 `ui-chimes-pack.mp4` 用 `crops.json` 切分。

| Asset ID | 建议 raw 文件名 | 输出目标 | 规格 |
| :--- | :--- | :--- | :--- |
| `click` | `click.mp4` | `public/audio/sfx/click.m4a` | Mono · 64kbps · Trim silence · -14dBFS |
| `toggle` | `toggle.mp4` | `public/audio/sfx/toggle.m4a` | Mono · 64kbps · Trim silence · -14dBFS |
| `dispatch` | `dispatch.mp4` | `public/audio/sfx/dispatch.m4a` | Mono · 64kbps · Trim silence · -14dBFS |
| `card` | `card.mp4` | `public/audio/sfx/card.m4a` | Mono · 64kbps · Trim silence · -14dBFS |
| `fanfare` | `fanfare.mp4` | `public/audio/sfx/fanfare.m4a` | Mono · 64kbps · Trim silence · -14dBFS |

- **`click`**：
  > **Veo Prompt:** Single crisp tactile industrial dashboard toggle-button micro-click with warm wooden marimba undertone, ultra-short 0.15-second clean UI foley, no background music, no talking, no human speech.
- **`toggle`**：
  > **Veo Prompt:** Clean ascending two-note wooden marimba and soft relay switch confirmation tone, 0.3-second bright UI feedback, no background music, no talking, no human speech.
- **`dispatch`**：
  > **Veo Prompt:** Crisp friendly two-tone radio dispatch chime on a sunny construction tablet, bright celesta ping, 0.4-second clean UI tone, no background music, no talking, no human speech.
- **`card`**：
  > **Veo Prompt:** Warm playful ascending three-note marimba chime like unlocking an illustrated engineering knowledge card, 0.6-second clean UI chime, no background music, no talking, no human speech.
- **`fanfare`**：
  > **Veo Prompt:** Cheerful sunlit major-key brass and marimba victory arpeggio fanfare (four ascending notes C5-E5-G5-C6) celebrating construction phase completion, 1.5 seconds, bright Pixar-style finish, no talking, no human speech.

---

## 3. 入库与验收命令

```bash
# 1. 下载素材后先检查文件含音轨且可读
/usr/bin/afinfo assets/raw-audio/horn-truck.mp4

# 2. 执行 DSP 转码、裁剪、循环无缝化、响度归一并更新 public/audio/manifest.json
node scripts/process-flow-audio.mjs

# 3. 校验全部已生成 .m4a
for f in public/audio/*/*.m4a; do /usr/bin/afinfo "$f" >/dev/null && echo "OK $f"; done
```
