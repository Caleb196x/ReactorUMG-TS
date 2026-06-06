# CSS 动画转换至 UE UMG 动画 — 设计方案

## 1. 现状分析

### 1.1 已有能力
| 模块 | 状态 |
|------|------|
| CSS 样式解析（颜色、字体、背景、边距、布局、Transform） | ✅ 完整 |
| CSS `transition` 属性解析 | ❌ 不存在 |
| CSS `animation` 属性解析 | ❌ 不存在 |
| CSS `@keyframes` 规则解析 | ❌ 不存在 |
| UE `WidgetAnimation` 播放 API（PlayAnimation/StopAnimation 等） | ✅ 类型声明完整，但无调用 |
| React Reconciler 动画调度 | ❌ commitUpdate 立即生效，无插值 |

### 1.2 核心约束
- **UE `WidgetAnimation`** 是蓝图预置资源，**无法在运行时动态创建**（需要 MovieScene轨道）
- `TimelineComponent` 是 Actor 级组件，不适配 Widget 层级
- 因此必须构建 **TypeScript 端的运行时 Tween 引擎**，在每帧 tick 中直接写入 Widget 属性

### 1.3 需要支持的 CSS 属性
```
transition: property duration timing-function delay
transition-property / transition-duration / transition-timing-function / transition-delay

animation: name duration timing-function delay iteration-count direction fill-mode play-state
animation-name / animation-duration / animation-timing-function / animation-delay
animation-iteration-count / animation-direction / animation-fill-mode / animation-play-state

@keyframes <name> {
  from / to / <percentage> { <css-properties> }
}
```

---

## 2. 架构设计

```
┌─────────────────────────────────────────────────────┐
│                   React JSX 层                       │
│  <div style={{transition: 'opacity 0.3s ease'}}>    │
│  <div style={{animation: 'fadeIn 1s ease-in-out'}}> │
└───────────────────┬─────────────────────────────────┘
                    │ props
                    ▼
┌─────────────────────────────────────────────────────┐
│            CSS Parser 层（新增模块）                   │
│                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────┐ │
│  │ keyframes    │  │ transition   │  │ animation  │ │
│  │ _parser.ts   │  │ _parser.ts   │  │ _parser.ts │ │
│  └──────┬───────┘  └──────┬───────┘  └─────┬──────┘ │
│         │                 │                │         │
│         ▼                 ▼                ▼         │
│  ┌──────────────────────────────────────────────┐   │
│  │          parsers/animation_types.ts           │   │
│  │   (统一数据结构：KeyframeRule, TransitionSpec │   │
│  │    AnimationSpec, EasingFunction)             │   │
│  └──────────────────────┬───────────────────────┘   │
└─────────────────────────┼───────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────┐
│           Animation Engine 层（新增模块）              │
│                                                      │
│  ┌────────────────┐  ┌─────────────────────────┐    │
│  │ animation      │  │ tween_engine.ts          │    │
│  │ _registry.ts   │  │ (核心 Tween 运行时)       │    │
│  │ (keyframe 存储)│  │ - Tween 实例管理          │    │
│  └────────────────┘  │ - Easing 函数库           │    │
│                      │ - 帧调度（UE Tick 驱动）   │    │
│                      │ - 属性插值                 │    │
│                      └──────────┬────────────────┘    │
│                                 │                     │
│  ┌──────────────────────────────┼──────────────────┐ │
│  │          interpolators.ts    │                   │ │
│  │  (按属性类型的插值器)          │                   │ │
│  │  - NumericInterpolator       │                   │ │
│  │  - ColorInterpolator         │                   │ │
│  │  - TransformInterpolator     │                   │ │
│  │  - MarginInterpolator        │                   │ │
│  └──────────────────────────────┴───────────────────┘ │
└─────────────────────────┬───────────────────────────┘
                          │ 每帧写入
                          ▼
┌─────────────────────────────────────────────────────┐
│            Converter + Renderer 层                    │
│  commitUpdate / updateWidget → 检测 transition       │
│  → 创建 Tween → TweenEngine.tick() → 写入 Widget    │
└─────────────────────────────────────────────────────┘
```

---

## 3. 数据结构定义

### 3.1 `parsers/animation_types.ts`

```typescript
export type CSSEasingFunction =
  | 'linear'
  | 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out'
  | 'step-start' | 'step-end'
  | `steps(${number}, ${'start' | 'end'})`
  | `cubic-bezier(${number},${number},${number},${number})`;

export interface TransitionSpec {
  properties: string[];       // 要过渡的CSS属性名，如 ['opacity', 'transform']
  duration: number;           // 秒
  easing: CSSEasingFunction;
  delay: number;              // 秒
}

export interface AnimationSpec {
  name: string;               // @keyframes 名称
  duration: number;           // 秒
  easing: CSSEasingFunction;
  delay: number;              // 秒
  iterationCount: number | 'infinite';
  direction: 'normal' | 'reverse' | 'alternate' | 'alternate-reverse';
  fillMode: 'none' | 'forwards' | 'backwards' | 'both';
  playState: 'running' | 'paused';
}

export interface KeyframeKey {
  offset: number;             // 0~1，from=0, to=1
}

export interface KeyframeRule {
  name: string;
  keyframes: Array<{
    offset: number;
    styles: Record<string, any>;  // 该关键帧的CSS属性
  }>;
}

// 内部 Tween 数据结构
export interface TweenInstance {
  id: number;
  widget: any;                // UE Widget 引用
  converter: any;             // ElementConverter 引用
  startTime: number;          // UE 时间（秒）
  propertyTweens: PropertyTween[];
  onComplete?: () => void;
}

export interface PropertyTween {
  property: string;           // UE 属性名（如 RenderOpacity）
  startValue: any;
  endValue: any;
  duration: number;
  delay: number;
  easing: (t: number) => number;
  interpolator: (from: any, to: any, progress: number) => any;
}
```

---

## 4. 模块详细设计

### 4.1 CSS 解析模块

#### `parsers/keyframes_parser.ts` — @keyframes 解析

**职责**：从 `<style>` 标签或 CSS 文本中提取 `@keyframes` 规则。

**解析策略**：
1. 在 `inline_style_registry.ts` 的 `parseInlineCss` 之前，先用正则提取 `@keyframes` 块
2. 每个关键帧的 `from`/`to`/百分比 转为 `offset: 0~1`
3. 关键帧内的 CSS 属性通过已有的 `convertCssToStyles2` 解析为 camelCase 对象

```
输入: @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
输出: KeyframeRule { name: 'fadeIn', keyframes: [{ offset: 0, styles: { opacity: '0' } }, { offset: 1, styles: { opacity: '1' } }] }
```

**关键正则**：
```typescript
// 匹配 @keyframes 块（处理嵌套花括号）
const KEYFRAMES_REGEX = /@keyframes\s+([\w-]+)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g;
// 匹配单个关键帧
const KEYFRAME_STEP_REGEX = /((?:from|to|\d+%)\s*(?:,\s*(?:from|to|\d+%))*)\s*\{([^{}]*)\}/g;
```

#### `parsers/transition_parser.ts` — transition 属性解析

**职责**：解析 CSS `transition` 简写和各长写属性。

```
输入: transition: opacity 0.3s ease-in-out 0.1s, transform 0.5s linear
输出: TransitionSpec[] = [
  { properties: ['opacity'], duration: 0.3, easing: 'ease-in-out', delay: 0.1 },
  { properties: ['transform'], duration: 0.5, easing: 'linear', delay: 0 }
]
```

**解析要点**：
- 简写 `transition` 可以逗号分隔多个过渡
- 每个过渡按 `property duration timing delay` 顺序解析
- `<time>` 值（s/ms）可以区分 duration 和 delay（第一个是 duration，第二个是 delay）
- 属性名 `all` 展开为所有可动画属性

#### `parsers/animation_parser.ts` — animation 属性解析

**职责**：解析 CSS `animation` 简写和各长写属性。

```
输入: animation: fadeIn 1s ease-in-out 0.2s 3 alternate forwards
输出: AnimationSpec {
  name: 'fadeIn', duration: 1, easing: 'ease-in-out',
  delay: 0.2, iterationCount: 3, direction: 'alternate', fillMode: 'forwards'
}
```

### 4.2 Easing 函数库

#### `animation/easing.ts`

将 CSS timing-function 映射为 `(t: number) => number` 数学函数：

```typescript
export const EASING_MAP: Record<string, (t: number) => number> = {
  'linear': t => t,
  'ease': cubicBezier(0.25, 0.1, 0.25, 1.0),
  'ease-in': cubicBezier(0.42, 0, 1.0, 1.0),
  'ease-out': cubicBezier(0, 0, 0.58, 1.0),
  'ease-in-out': cubicBezier(0.42, 0, 0.58, 1.0),
  // step-start, step-end → steps()
  // cubic-bezier(a,b,c,d) → 通用三次贝塞尔求解
};

export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number;
export function steps(count: number, direction: 'start' | 'end'): (t: number) => number;
export function parseEasing(css: CSSEasingFunction): (t: number) => number;
```

### 4.3 属性插值器

#### `animation/interpolators.ts`

不同类型的属性需要不同的插值策略：

| CSS 属性 | UE 属性 | 插值类型 | 说明 |
|----------|---------|----------|------|
| `opacity` | `RenderOpacity` | 数值 | 0~1 线性 |
| `transform` | `RenderTransform` | 复合 | translation/scale/rotation/shear 分别插值 |
| `width/height` | Slot `Size` | 数值 | 像素值 |
| `color/background-color` | `SetColorAndOpacity` | 颜色 | RGBA 各通道分别插值（LinearColor） |
| `margin/padding` | Slot `Padding` | 四数值 | Top/Right/Bottom/Left 分别插值 |
| `visibility` | `Visibility` | 离散 | 不插值，到达关键帧时直接切换 |
| `font-size` | `Font.Size` | 数值 | 像素值 |
| `letter-spacing` | `Font.LetterSpacing` | 数值 | 像素值 |
| `border-radius` | `OutlineSettings` | 数值 | 像素值 |

```typescript
export interface Interpolator {
  interpolate(from: any, to: any, t: number): any;
  apply(widget: any, propertyName: string, value: any): void;
}

// 数值插值
class NumericInterpolator implements Interpolator { ... }
// 颜色插值 (RGBA 各通道)
class ColorInterpolator implements Interpolator { ... }
// Transform 插值 (分解为 translation/scale/rotation/shear)
class TransformInterpolator implements Interpolator { ... }
// Margin 插值 (四个方向)
class MarginInterpolator implements Interpolator { ... }
// 离散值 (不插值)
class DiscreteInterpolator implements Interpolator { ... }
```

### 4.4 Tween 运行时引擎

#### `animation/tween_engine.ts`

**核心职责**：
1. 管理所有活跃的 Tween 实例
2. 接收 UE Tick 驱动，每帧更新所有 Tween
3. 按时间进度计算插值并写入 Widget 属性
4. 处理 Tween 完成/取消/暂停

```typescript
export class TweenEngine {
  private tweens: Map<number, TweenInstance>;
  private nextId: number;
  private animationFrameHandle: number;

  // 启动帧循环（使用 UE 的 setInterval 或 requestAnimationFrame 等效机制）
  start(): void;

  // 停止帧循环
  stop(): void;

  // 每帧调用
  tick(currentTime: number): void;

  // 创建 Transition Tween（属性从旧值到新值）
  createTransition(
    widget: any,
    converter: any,
    transitionSpec: TransitionSpec,
    oldProps: any,
    newProps: any
  ): number; // tween id

  // 创建 Animation Tween（@keyframes 驱动）
  createAnimation(
    widget: any,
    converter: any,
    animationSpec: AnimationSpec,
    keyframeRule: KeyframeRule,
    resolvedStyles: Record<string, any>
  ): number;

  // 暂停/恢复/取消
  pause(tweenId: number): void;
  resume(tweenId: number): void;
  cancel(tweenId: number): void;

  // 取消某个 Widget 上的所有 Tween
  cancelAllForWidget(widget: any): void;
}
```

**帧调度方式**：
由于运行在 UE + PuerTS 环境中，不能使用浏览器的 `requestAnimationFrame`。有两种方案：

- **方案A**：使用 `setInterval(tick, 16)` 作为近似 60fps 的帧循环
- **方案B**：在 ReactorUMG 插件的 C++ 侧暴露一个 `OnTick` 回调到 TypeScript（推荐，更精确）

### 4.5 Keyframe 注册表

#### `animation/animation_registry.ts`

存储从 `<style>` 标签中解析的 `@keyframes` 规则，供 `animation-name` 引用：

```typescript
export class AnimationRegistry {
  private keyframes: Map<string, KeyframeRule>;
  private sourceId: string;

  // 注册 keyframes
  register(sourceId: string, rules: KeyframeRule[]): void;

  // 按 name 查找
  get(name: string): KeyframeRule | undefined;

  // 清除某个 source 的 keyframes
  clearForSource(sourceId: string): void;
}
```

### 4.6 与现有管道集成

#### Converter 集成 (`converter.ts` 改造)

在 `ElementConverter` 基类中增加动画相关逻辑：

```typescript
// 新增 PropMaps 条目
this.PropMaps = {
    ...existingMaps,
    // transition 和 animation 不直接映射，走特殊处理
};

// 新增方法
shouldTransition(oldProps: any, newProps: any): boolean;
createTransitionTweens(oldProps: any, newProps: any): void;
applyAnimationSpec(): void;
```

#### Renderer 集成 (`renderer.ts` 改造)

在 `commitUpdate` 钩子中，检测属性变化时先判断是否有 transition：

```typescript
commitUpdate(instance, updatePayload, type, oldProps, newProps) {
  const transitionSpec = parseTransitionFromProps(newProps);
  if (transitionSpec) {
    // 有 transition：检测哪些属性变了，创建 Tween
    const changedProps = findChangedProps(oldProps, newProps);
    tweenEngine.createTransition(instance.widget, instance.converter, transitionSpec, oldProps, newProps);
  } else {
    // 无 transition：立即更新（现有行为）
    instance.update(oldProps, newProps);
  }

  // 检查 animation 属性
  const animationSpec = parseAnimationFromProps(newProps);
  if (animationSpec) {
    const keyframeRule = animationRegistry.get(animationSpec.name);
    if (keyframeRule) {
      tweenEngine.createAnimation(instance.widget, instance.converter, animationSpec, keyframeRule, getAllStyles(type, newProps));
    }
  }
}
```

#### Style 标签解析增强 (`inline_style_registry.ts` 改造)

在解析 `<style>` 内容前，先提取 `@keyframes` 块：

```typescript
export function parseInlineCss(cssText: string, declarationParser): ParsedRule[] {
  // 1. 先提取 @keyframes，注册到 AnimationRegistry
  const { cssWithoutKeyframes, keyframeRules } = extractKeyframes(cssText);
  animationRegistry.register(sourceId, keyframeRules);

  // 2. 剩余的 CSS 走现有解析逻辑
  const rules = parseRegularCss(cssWithoutKeyframes, declarationParser);
  return rules;
}
```

---

## 5. 可动画属性白名单

以下 CSS 属性支持平滑过渡动画：

| 优先级 | CSS 属性 | UE 目标属性 | 插值类型 |
|--------|----------|-------------|----------|
| P0 | `opacity` | `RenderOpacity` | 数值 0~1 |
| P0 | `transform` | `RenderTransform` | 复合 |
| P0 | `color` | 文本颜色 | 颜色 |
| P0 | `background-color` | 背景颜色 | 颜色 |
| P1 | `width` / `height` | Slot Size | 数值 |
| P1 | `margin` / `padding` | Slot Margin/Padding | 四数值 |
| P1 | `font-size` | Font.Size | 数值 |
| P2 | `border-radius` | OutlineSettings | 数值 |
| P2 | `visibility` | Visibility | 离散 |
| P2 | `letter-spacing` | Font.LetterSpacing | 数值 |

---

## 6. 文件结构

```
parsers/
  animation_types.ts       # 共享类型定义
  keyframes_parser.ts      # @keyframes 解析
  transition_parser.ts     # transition 属性解析
  animation_parser.ts      # animation 属性解析

animation/
  easing.ts                # CSS timing-function → 数学函数
  interpolators.ts         # 属性插值器
  tween_engine.ts          # Tween 运行时引擎
  animation_registry.ts    # @keyframes 存储注册表
```

---

## 7. 实施阶段

### Phase 1 — 基础设施（1-2周）
1. 创建 `animation_types.ts` 类型定义
2. 实现 `easing.ts` — 所有 CSS timing-function
3. 实现 `interpolators.ts` — 数值、颜色、Transform 插值器
4. 实现 `tween_engine.ts` 核心调度

### Phase 2 — Transition 支持（1周）
1. 实现 `transition_parser.ts`
2. 改造 `renderer.ts` 的 `commitUpdate` 钩子
3. 改造 `converter.ts` 集成 transition 触发
4. 单元测试

### Phase 3 — Animation + @keyframes 支持（1-2周）
1. 实现 `keyframes_parser.ts`
2. 实现 `animation_parser.ts`
3. 实现 `animation_registry.ts`
4. 改造 `inline_style_registry.ts` 提取 @keyframes
5. 改造 `renderer.ts` 处理 animation 属性
6. 支持多关键帧、iteration-count、direction、fill-mode
7. 单元测试

### Phase 4 — 优化与扩展（可选）
1. P2 属性支持（border-radius 等）
2. 性能优化（批量属性写入、减少 GC）
3. `animation-play-state` 暂停/恢复控制
4. React Hooks API：`useAnimation()` / `useTransition()`
5. 声明式 API：`<AnimatedDiv>` 组件

---

## 8. 使用示例

### 8.1 CSS Transition

```tsx
function MyComponent() {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        width: 200,
        height: 100,
        backgroundColor: hovered ? 'red' : 'blue',
        opacity: hovered ? 1 : 0.5,
        transition: 'background-color 0.3s ease, opacity 0.3s ease'
      }}
    />
  );
}
```

### 8.2 CSS Animation + @keyframes

```tsx
function MyComponent() {
  return (
    <>
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0px); }
        }
      `}</style>
      <div style={{
        animation: 'fadeIn 0.5s ease-out forwards'
      }}>
        Hello ReactorUMG!
      </div>
    </>
  );
}
```

### 8.3 React Hooks（Phase 4 扩展）

```tsx
function MyComponent() {
  const [ref, animate] = useAnimation();

  useEffect(() => {
    animate({
      opacity: [0, 1],
      transform: ['translateY(20px)', 'translateY(0)'],
      duration: 500,
      easing: 'ease-out'
    });
  }, []);

  return <div ref={ref}>Animated!</div>;
}
```
