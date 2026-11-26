# Gemini Neon 生成 HTML 游戏的 Prompt 指南

## 关键写法原则
| 目标 | 关键技巧 |
|------|----------|
| **简洁** | 用 **一句话** 说明目标；余下空间用于 **约束条件**（语言、库、文件名）。 |
| **明确** | 明确 **输入**（如角色、玩法）和 **输出**（完整 HTML、单文件 JS、代码块）。 |
| **限制范围** | 限制 **代码行数**、**文件大小**、**依赖**（只使用原生或指定库）。 |
| **示例** | 给出 **最小示例**（1‑2 行）或 **期望输出片段**，帮助模型对齐。 |
| **分段** | 把需求拆成 **两条或三条** 简短指令（如 "生成 HTML 框架 + 生成 JS 交互"。） |
| **使用代码块标记** | 用 ````html、````javascript 包围代码，模型会把它们视作 **代码而非文字**，省掉解释性 token。 |

## 推荐 Prompt 模板（中英双语）

### 模板 1：完整单文件游戏
```
生成一个只使用原生 HTML、CSS、JavaScript 的 200×200px “点击计数器”小游戏。要求：
• 单个 index.html 文件，所有代码内联。
• 代码在 <body> 中放置一个按钮，点击后显示累计次数。
• 用 <style> 设置按钮居中，背景颜色 #4CAF5   0，文字白色。
• 只返回完整的 HTML 代码块（不要解释）。
```

**English version**
```
Generate a 200×200 px “click counter” mini‑game using only native HTML, CSS and JavaScript. Requirements:
• One index.html file with all code inline.
• A button in <body> that increments a counter on each click.
• Center the button with <style>, background #4CAF50, white text.
• Return ONLY the full HTML code block (no explanation).
```

### 模板 2：分步生成（先结构后交互）
```
1️⃣ 生成一个包含 <canvas id="game"> 的 HTML 页面骨架，宽 400 px，高 300 px。
2️⃣ 生成对应的 JavaScript：在 canvas 上绘制一个红色方块，点击后方块在水平轴往返移动。
请分别用 ```html 和 ```javascript 包裹代码，且仅返回代码块。
```

**English version**
```
1️⃣ Create an HTML skeleton containing <canvas id="game">, size 400×300 px.
2️⃣ Provide JavaScript that draws a red square on the canvas and moves it left‑right on click.
Return the HTML in ```html and the JS in ```javascript blocks only.
```

## 常用关键词（可直接复制）
- “只返回代码块” / “return only code blocks”
- “单文件” / “single‑file”
- “原生” / “native”
- “行数 ≤ XX” / “≤ XX lines”
- “不需要注释” / “no comments needed”
- “使用 <…> 标签” / “use <…> tag”

## 示例对话
**用户 Prompt**
```
生成一个只使用原生 HTML、CSS、JavaScript 的 150×150 px “弹跳球”小游戏。
- 单文件 index.html，所有代码内联。
- 页面中心放一个 <canvas>，球在 canvas 中上下弹跳。
- 不需要解释或注释，只返回完整的 HTML 代码块。
```

**Gemini Neon 回答（示例）**
```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>弹跳球</title>
<style>
  body,html{margin:0;height:100%;display:flex;justify-content:center;align-items:center;background:#f0f0f0}
  canvas{border:1px solid #333;background:#fff}
</style>
</head>
<body>
<canvas id="game" width="150" height="150"></canvas>
<script>
const c=document.getElementById('game'), ctx=c.getContext('2d');
let y=75, vy=2;
function draw(){ ctx.clearRect(0,0,150,150); ctx.beginPath(); ctx.arc(75,y,15,#ff5722); ctx.fill();}
function step(){ y+=vy; if(y>135||y<15) vy=-vy; draw();}
setInterval(step,16);
</script>
</body>
</html>
```

## 常见错误及防止办法
| 错误 | 原因 | 改进 Prompt |
|------|------|--------------|
| 模型返回解释性文字 | 未明确 “只返回代码”。 | 加入 “仅返回代码块，不解释”。 |
| 输出多文件结构 | 未指明 “单文件”。 | 加入 “所有代码必须在同一个 index.html”。 |
| 代码行数超出预期 | 未限制行数或需求过于复杂。 | 加入 “整体代码 ≤ 50 行”。 |
| 使用外部库 | 未说明 “仅原生”。 | 加入 “不使用任何第三方库”。 |

---
*以上内容已保存为 `gemini_neon_html_game.md`，可在本目录中查看或编辑。*