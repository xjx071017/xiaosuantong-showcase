import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'

type PhaseKey = 'collect' | 'admit' | 'operate'
type RangeKey = 'week' | 'month'
type ScenarioKey = 'course' | 'code' | 'research'
type ModelKey = 'deepseek' | 'gpt' | 'qwen'

type Scenario = {
  name: string
  short: string
  prompt: string
  budget: string
  tokens: number
}

const scenarios: Record<ScenarioKey, Scenario> = {
  course: {
    name: '课程助手',
    short: '课堂问答',
    prompt: '请用三个例子解释二分查找，并给出复杂度。',
    budget: '课程 A · 80 人',
    tokens: 1268,
  },
  code: {
    name: '编程协作',
    short: '代码诊断',
    prompt: '分析这段异步请求代码的竞态问题，给出最小修改方案。',
    budget: '软件工程 · 第 6 周',
    tokens: 2840,
  },
  research: {
    name: '科研实验',
    short: '长文分析',
    prompt: '比较两份实验记录中的误差来源，并生成结构化复核清单。',
    budget: '课题组 · 实验 03',
    tokens: 5260,
  },
}

const models: Record<ModelKey, { name: string; group: string; provider: string; rate: number; latency: string }> = {
  deepseek: { name: 'DeepSeek V4.1', group: '校内授权', provider: '自部署 / 官方渠道', rate: 1.2, latency: '1.8s' },
  gpt: { name: 'GPT-6.2', group: '课程专用', provider: '受控上游通道', rate: 2.8, latency: '2.4s' },
  qwen: { name: 'Qwen 3.5', group: '校园 GPU', provider: '推理节点 A', rate: 0.7, latency: '1.3s' },
}

const phases: Record<PhaseKey, {
  index: string
  kicker: string
  title: string
  summary: string
  detail: string
  metric: string
  metricLabel: string
  steps: { label: string; value: string; state: 'done' | 'live' | 'next' }[]
}> = {
  collect: {
    index: '01',
    kicker: '收',
    title: '渠道准入',
    summary: '能接入，不等于能开放。',
    detail: '先验证接口协议、鉴权方式、模型清单和真实回复，再核对计费基价，最后才进入可选目录。',
    metric: '4 / 6',
    metricLabel: '首批模型通过准入',
    steps: [
      { label: '登记上游端点', value: '鉴权与模型清单已登记', state: 'done' },
      { label: '发送真实请求', value: 'P95 响应 1.7s · 流式通过', state: 'done' },
      { label: '核对价格与权限', value: '缺少计费依据的 2 款暂缓', state: 'live' },
    ],
  },
  admit: {
    index: '02',
    kicker: '纳',
    title: '统一授权',
    summary: '一个入口，按项目发放能力。',
    detail: '课程、课题组和个人实验获得独立项目 Key。每个 Key 绑定模型、额度、有效期和访问范围。',
    metric: '3 类',
    metricLabel: '项目权限独立配置',
    steps: [
      { label: '课程 A · 80 人', value: '额度 200 / 5000 · 90 天', state: 'done' },
      { label: '科研实验 03', value: '仅允许 Qwen / DeepSeek', state: 'live' },
      { label: '个人开发试验', value: '每日限额 · 自动回收', state: 'next' },
    ],
  },
  operate: {
    index: '03',
    kicker: '管',
    title: '运行与追账',
    summary: '每一次调用，都能沿同一个编号追溯。',
    detail: '网关记录模型、分组、上游、首字时间、Token 与费用。失败请求单独统计，已输出内容不会静默重放。',
    metric: '1 条链路',
    metricLabel: '从学生侧查到上游尝试',
    steps: [
      { label: '学生看到', value: '模型、响应、实际费用', state: 'done' },
      { label: '运维看到', value: '渠道、重试、首字延迟', state: 'done' },
      { label: '运营看到', value: '项目额度、账单与趋势', state: 'live' },
    ],
  },
}

const roadmap = [
  {
    label: '当前底座',
    tag: '已具备',
    title: '统一模型 API 网关',
    text: '渠道接入、项目 Key、权限、计量、日志与运营后台已经形成完整链路。',
    nodes: ['接入渠道', '统一 API', '项目授权', '用量与费用'],
  },
  {
    label: '校园试点',
    tag: '下一步',
    title: '课程与科研服务层',
    text: '接入校园统一身份、课程名单、项目额度、审批流程和校内模型端点。',
    nodes: ['统一身份', '课程配额', '端点白名单', '合规留痕'],
  },
  {
    label: '未来方向',
    tag: '规划中',
    title: '模型算力运营平台',
    text: '连接校园 GPU、推理调度、模型评测和质量监控，形成可计量的算力供给。',
    nodes: ['GPU 节点', '推理调度', '模型评测', '质量观测'],
  },
]


type DocKey = 'student' | 'admin' | 'billing'
type StackMode = 'current' | 'future'

type ClassUsage = {
  college: string
  className: string
  grade: string
  major: string
  users: number
  requests: number
  tokens: number
  cost: number
  success: number
  model: string
  trend: number
}

const projectFacts = [
  { tag: '定位', title: '模型服务控制面', text: '统一管理模型渠道、项目 Key、调用权限、用量与费用。' },
  { tag: '使用者', title: '学生、教师与运维', text: '学生调用已授权模型，教师发放课程额度，运维维护渠道与异常。' },
  { tag: '解决的问题', title: '多平台分散、费用难核', text: '把多个账户、地址、模型名和账单收敛到一个入口，并保留请求链路。' },
  { tag: '当前边界', title: '不直接调度校园 GPU', text: 'GPU 接入、推理排队和模型评测属于下一阶段，现有页面不把它们写成已上线。' },
]

const pptMappings = [
  { label: '使用场景', title: '多模型接入与统一账号', detail: '对应 PPT：学生需要分别注册、充值、配置多个模型平台。', status: '已具备' },
  { label: '收', title: '渠道准入', detail: '协议、鉴权、模型清单、真实回复与价格核对后才开放。', status: '已具备' },
  { label: '纳', title: '项目授权', detail: '项目 Key 绑定模型范围、额度、有效期与使用分组。', status: '已具备' },
  { label: '管', title: '日志与核账', detail: '请求编号贯穿学生侧、运维日志与运营账单。', status: '已具备' },
  { label: '异常回退', title: '权限与价格双约束', detail: '仅在同模型、同权限且实际价格不升高时回退；已输出内容不静默重放。', status: '定制验证' },
  { label: '校园 GPU', title: '模型算力运营', detail: '校内端点、课程配额、GPU 排队和质量评估作为下一阶段建设。', status: '规划中' },
]

const currentStack = [
  { layer: '模型协议', items: ['OpenAI Chat / Responses', 'Anthropic Messages', 'Gemini 原生接口'] },
  { layer: '网关服务', items: ['Go + Gin', 'New API 底座', '流式响应与渠道重试'] },
  { layer: '权限与计量', items: ['用户 / 分组 / 项目 Key', '模型范围与额度', 'Token、缓存与费用日志'] },
  { layer: '管理与数据', items: ['React 19 + TypeScript', 'SQLite / MySQL / PostgreSQL', 'Redis 可选'] },
  { layer: '部署与观测', items: ['Cloudflare + Caddy', 'HTTPS 与请求编号', '模型健康与运营看板'] },
]

const futureStack = [
  { layer: '校园身份', items: ['统一身份 SSO / OIDC', '教师、课程与班级映射', '项目审批与自动回收'] },
  { layer: '算力接入', items: ['校园 GPU 节点', 'vLLM / 推理服务端点', '模型注册与容量标签'] },
  { layer: '调度与治理', items: ['课程优先级与配额', '队列、并发与超时策略', '端点白名单与脱敏'] },
  { layer: '质量与可观测', items: ['模型可用性与首字延迟', '能力评测与降智检测', '成本、审计与告警'] },
  { layer: '教学与运营', items: ['课程用量与实验报告', '院系 / 班级消耗看板', '教学效果与资源复盘'] },
]

const teachingDocs: Record<DocKey, {
  label: string
  title: string
  intro: string
  steps: { title: string; text: string }[]
  codeTitle: string
  code: string
  checks: string[]
}> = {
  student: {
    label: '学生接入',
    title: '从项目 Key 到第一条模型回复',
    intro: '适用于课程实验、毕业设计和学生竞赛。模型名称与服务地址以学校最终发布为准。',
    steps: [
      { title: '01 · 登录并加入项目', text: '通过校园统一身份或个人账号登录，加入课程、课题组或竞赛项目。' },
      { title: '02 · 创建项目 Key', text: '在令牌页创建独立 Key，按项目设置模型范围、额度和有效期。' },
      { title: '03 · 配置客户端', text: 'OpenAI 兼容工具填写 BASE_URL/v1；Claude 客户端填写 BASE_URL；模型名照站内目录填写。' },
      { title: '04 · 验证与核对', text: '先发送短请求确认 HTTP 200，再检查用量日志中的 Token、费用和请求编号。' },
    ],
    codeTitle: 'Python / OpenAI 兼容示例',
    code: `import os\nfrom openai import OpenAI\n\nclient = OpenAI(\n    api_key=os.environ["XST_API_KEY"],\n    base_url="https://api.example.edu/v1",\n)\n\nresp = client.chat.completions.create(\n    model="deepseek-v4.1-flash",\n    messages=[{"role": "user", "content": "解释二分查找"}],\n)\nprint(resp.choices[0].message.content)`,
    checks: ['401：检查 Key 是否复制完整', '403：检查项目是否获准该模型', '429：降低并发或调整项目额度', '超时：检查服务地址、网络与上游状态'],
  },
  admin: {
    label: '管理员接入',
    title: '从上游端点到一个可开放渠道',
    intro: '渠道进入模型广场前，必须完成协议、鉴权、模型清单、真实响应、价格与权限六项检查。',
    steps: [
      { title: '01 · 登记渠道', text: '填写上游类型、服务地址、凭据和模型名，凭据只保存在后台。' },
      { title: '02 · 拉取与测试', text: '从上游获取模型清单，发送非流式与流式真实请求，核对回复内容与耗时。' },
      { title: '03 · 定价和分组', text: '配置输入、输出、缓存价格与分组倍率；价格依据未确认时暂缓开放。' },
      { title: '04 · 分配与监控', text: '将渠道加入课程授权分组，观察首字延迟、成功率、重试和实际扣费。' },
    ],
    codeTitle: '统一接口检查清单',
    code: `GET  /v1/models                 # 模型目录\nPOST /v1/chat/completions        # OpenAI Chat\nPOST /v1/responses               # OpenAI Responses\nPOST /v1/messages                # Claude Messages\nPOST /v1beta/models/{model}:generateContent  # Gemini\n\n验收：HTTP 200 + 真实回复 + 用量记录 + 实际扣费可解释`,
    checks: ['同一模型至少验证一条正常请求', '检查流式结束与断流行为', '故障回退不突破模型与分组权限', '价格、缓存和上游重试分别留痕'],
  },
  billing: {
    label: '计费与追溯',
    title: '一笔请求为什么扣这些费用',
    intro: '学生、运维和运营使用同一个请求编号。任何金额都能回溯到模型、Token、缓存与分组价格。',
    steps: [
      { title: '01 · 记录请求事实', text: '保存请求编号、模型、分组、渠道、状态、首字时间和总耗时。' },
      { title: '02 · 分开计量', text: '统计输入、输出、缓存读取和缓存写入，避免缓存被重复叠加。' },
      { title: '03 · 按规则计算', text: '费用 = 输入 × 输入价 + 输出 × 输出价 + 缓存 × 缓存价，再应用分组倍率。' },
      { title: '04 · 对账与申诉', text: '学生提供请求编号，运维确认渠道轨迹，运营解释实际扣费与失败扣额为 0 的条件。' },
    ],
    codeTitle: '演示账单',
    code: `请求编号：REQ-20261202-4Y2D\n模型：DeepSeek V4.1 · 校园授权\n输入：39 tokens（含缓存读取 26）\n输出：2 tokens\n单价：$2 / 百万 tokens\n费用：(39 + 2) × 2 / 1,000,000 = $0.000082\n状态：200 OK · 已记账`,
    checks: ['成功请求按实际用量计费', '错误请求是否扣费按实际样本与规则核对', '上游重试不等于客户重复扣款', '已输出部分内容时不静默重放'],
  },
}

const classUsage: ClassUsage[] = [
  { college: '公路与轨道学院', className: '2024级道路与桥梁工程技术1班', grade: '2024级', major: '道路与桥梁工程技术', users: 48, requests: 18240, tokens: 86.4, cost: 423.8, success: 99.4, model: 'DeepSeek V4.1', trend: 14.2 },
  { college: '公路与轨道学院', className: '2024级城市轨道交通工程技术2班', grade: '2024级', major: '城市轨道交通工程技术', users: 42, requests: 15680, tokens: 74.2, cost: 361.6, success: 99.1, model: 'Qwen 3.5', trend: 9.8 },
  { college: '公路与轨道学院', className: '2025级道路与桥梁工程技术2班', grade: '2025级', major: '道路与桥梁工程技术', users: 39, requests: 12040, tokens: 58.7, cost: 287.3, success: 98.7, model: 'DeepSeek V4.1', trend: 21.5 },
  { college: '公路与轨道学院', className: '2025级工程造价1班', grade: '2025级', major: '工程造价', users: 36, requests: 9620, tokens: 44.1, cost: 214.5, success: 99.0, model: 'Qwen 3.5', trend: 7.4 },
  { college: '汽车与航空学院', className: '2024级新能源汽车技术1班', grade: '2024级', major: '新能源汽车技术', users: 46, requests: 19380, tokens: 92.8, cost: 454.7, success: 99.3, model: 'DeepSeek V4.1', trend: 17.6 },
  { college: '汽车与航空学院', className: '2024级汽车检测与维修技术2班', grade: '2024级', major: '汽车检测与维修技术', users: 41, requests: 16120, tokens: 78.6, cost: 383.2, success: 98.8, model: 'Qwen 3.5', trend: 11.3 },
  { college: '汽车与航空学院', className: '2025级无人机应用技术1班', grade: '2025级', major: '无人机应用技术', users: 37, requests: 12460, tokens: 61.4, cost: 301.4, success: 99.5, model: 'GPT-6.2', trend: 25.2 },
  { college: '汽车与航空学院', className: '2025级智能工程机械运用技术1班', grade: '2025级', major: '智能工程机械运用技术', users: 34, requests: 10240, tokens: 53.2, cost: 267.9, success: 98.5, model: 'DeepSeek V4.1', trend: 8.6 },
  { college: '交通信息学院', className: '2024级人工智能技术应用1班', grade: '2024级', major: '人工智能技术应用', users: 56, requests: 26760, tokens: 128.5, cost: 596.1, success: 99.6, model: 'Qwen 3.5', trend: 31.8 },
  { college: '交通信息学院', className: '2024级大数据技术1班', grade: '2024级', major: '大数据技术', users: 52, requests: 24180, tokens: 118.3, cost: 548.7, success: 99.2, model: 'DeepSeek V4.1', trend: 18.9 },
  { college: '交通信息学院', className: '2025级计算机网络技术2班', grade: '2025级', major: '计算机网络技术', users: 45, requests: 18640, tokens: 87.6, cost: 401.2, success: 98.9, model: 'GPT-6.2', trend: 23.4 },
  { college: '交通信息学院', className: '2025级智能交通技术1班', grade: '2025级', major: '智能交通技术', users: 41, requests: 15760, tokens: 76.8, cost: 350.9, success: 99.1, model: 'Qwen 3.5', trend: 15.7 },
  { college: '物流与交通管理学院', className: '2024级现代物流管理1班', grade: '2024级', major: '现代物流管理', users: 34, requests: 8180, tokens: 39.2, cost: 192.5, success: 98.6, model: 'DeepSeek V4.1', trend: 6.8 },
  { college: '物流与交通管理学院', className: '2024级大数据与会计2班', grade: '2024级', major: '大数据与会计', users: 32, requests: 7240, tokens: 28.6, cost: 143.7, success: 99.0, model: 'Qwen 3.5', trend: 4.1 },
  { college: '物流与交通管理学院', className: '2025级智能物流技术1班', grade: '2025级', major: '智能物流技术', users: 30, requests: 7660, tokens: 36.1, cost: 174.3, success: 98.4, model: 'DeepSeek V4.1', trend: 12.6 },
  { college: '物流与交通管理学院', className: '2025级跨境电子商务1班', grade: '2025级', major: '跨境电子商务', users: 28, requests: 6240, tokens: 24.7, cost: 119.6, success: 98.8, model: 'GPT-6.2', trend: 9.2 },
  { college: '航海学院', className: '2024级航海技术1班', grade: '2024级', major: '航海技术', users: 35, requests: 8820, tokens: 42.3, cost: 207.4, success: 98.7, model: 'DeepSeek V4.1', trend: 7.9 },
  { college: '航海学院', className: '2024级轮机工程技术2班', grade: '2024级', major: '轮机工程技术', users: 31, requests: 7380, tokens: 35.4, cost: 173.6, success: 99.2, model: 'Qwen 3.5', trend: 5.3 },
  { college: '航海学院', className: '2025级船舶电子电气技术1班', grade: '2025级', major: '船舶电子电气技术', users: 29, requests: 6780, tokens: 31.2, cost: 153.1, success: 98.9, model: 'DeepSeek V4.1', trend: 10.1 },
  { college: '航海学院', className: '2025级港口与航运管理1班', grade: '2025级', major: '港口与航运管理', users: 28, requests: 6040, tokens: 27.6, cost: 135.4, success: 98.5, model: 'Qwen 3.5', trend: 6.2 },
  { college: '建筑与艺术设计学院', className: '2024级建筑工程技术1班', grade: '2024级', major: '建筑工程技术', users: 38, requests: 9860, tokens: 48.6, cost: 238.4, success: 98.9, model: 'GPT-6.2', trend: 13.5 },
  { college: '建筑与艺术设计学院', className: '2024级虚拟现实技术应用2班', grade: '2024级', major: '虚拟现实技术应用', users: 36, requests: 10440, tokens: 51.8, cost: 254.1, success: 99.0, model: 'Qwen 3.5', trend: 17.8 },
  { college: '建筑与艺术设计学院', className: '2025级艺术设计1班', grade: '2025级', major: '艺术设计', users: 31, requests: 6420, tokens: 32.4, cost: 158.9, success: 98.6, model: 'GPT-6.2', trend: 8.4 },
  { college: '建筑与艺术设计学院', className: '2025级建筑装饰工程技术1班', grade: '2025级', major: '建筑装饰工程技术', users: 30, requests: 5920, tokens: 29.3, cost: 143.8, success: 98.7, model: 'Qwen 3.5', trend: 5.9 },
]

const schoolColleges = ['全部院系', '公路与轨道学院', '汽车与航空学院', '交通信息学院', '物流与交通管理学院', '航海学院', '建筑与艺术设计学院']

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4 10h11M11 5l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="m4 10 4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 42 42" aria-hidden="true">
      <path d="M21 4 35.7 12.5v17L21 38 6.3 29.5v-17L21 4Z" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="m12 15.5 9-5.2 9 5.2-9 5.2-9-5.2Zm0 5.2 9 5.2 9-5.2M21 20.7v10.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function HeroConsole() {
  return (
    <div className="hero-console" aria-label="模型服务控制台动态示意">
      <div className="console-topline">
        <span className="console-title"><i /> 模型服务控制台</span>
        <span className="console-live"><b /> LIVE</span>
      </div>
      <div className="console-body">
        <div className="console-metrics">
          <div>
            <span>在线模型</span>
            <strong>112</strong>
            <small>9 个供应商</small>
          </div>
          <div>
            <span>本周请求</span>
            <strong>35.6<span>万</span></strong>
            <small className="up">↑ 12.4%</small>
          </div>
          <div>
            <span>成功率</span>
            <strong>99.2<span>%</span></strong>
            <small>排除业务拒绝</small>
          </div>
        </div>

        <div className="flow-stage" aria-hidden="true">
          <div className="flow-grid" />
          <svg className="flow-lines" viewBox="0 0 620 330" preserveAspectRatio="none">
            <defs>
              <linearGradient id="lineGlow" x1="0" x2="1">
                <stop offset="0" stopColor="#5eead4" stopOpacity=".15" />
                <stop offset=".55" stopColor="#5eead4" stopOpacity=".95" />
                <stop offset="1" stopColor="#b7f171" stopOpacity=".45" />
              </linearGradient>
            </defs>
            <path className="flow-path path-one" d="M68 168 C145 168 155 88 238 88" />
            <path className="flow-path path-two" d="M68 168 C145 168 155 245 238 245" />
            <path className="flow-path path-three" d="M382 92 C455 92 467 168 545 168" />
            <path className="flow-path path-four" d="M382 238 C455 238 467 168 545 168" />
            <circle className="flow-dot dot-one" r="5"><animateMotion dur="2.8s" repeatCount="indefinite" path="M68 168 C145 168 155 88 238 88" /></circle>
            <circle className="flow-dot dot-two" r="5"><animateMotion dur="3.3s" repeatCount="indefinite" path="M68 168 C145 168 155 245 238 245" /></circle>
            <circle className="flow-dot dot-three" r="5"><animateMotion dur="2.4s" repeatCount="indefinite" path="M382 92 C455 92 467 168 545 168" /></circle>
          </svg>

          <div className="flow-node users-node">
            <span className="node-icon">学</span>
            <b>学生项目</b>
            <small>课程 · 科研 · 开发</small>
          </div>
          <div className="flow-node channel-node top-node">
            <span className="node-status green" />
            <b>官方 API</b>
            <small>OpenAI 协议</small>
          </div>
          <div className="flow-node channel-node bottom-node">
            <span className="node-status lime" />
            <b>校园模型</b>
            <small>Qwen · 自部署</small>
          </div>

          <div className="gateway-node">
            <div className="gateway-rings" />
            <div className="gateway-core">
              <BrandMark />
              <strong>校算通</strong>
              <small>统一网关</small>
            </div>
            <span className="orbit-label orbit-a">鉴权</span>
            <span className="orbit-label orbit-b">选路</span>
            <span className="orbit-label orbit-c">计量</span>
          </div>

          <div className="flow-node result-node">
            <span className="result-pulse" />
            <b>请求完成</b>
            <small>27K tokens · ¥0.04</small>
            <em>REQ · 7F2A</em>
          </div>
        </div>

        <div className="console-log">
          <span className="log-time">15:32:06</span>
          <span className="log-model">qwen3.5 · 课程 A</span>
          <span className="log-state">200 OK</span>
          <span className="log-cost">¥0.0042</span>
        </div>
      </div>
    </div>
  )
}

function RequestSimulator() {
  const [scenario, setScenario] = useState<ScenarioKey>('course')
  const [model, setModel] = useState<ModelKey>('qwen')
  const [stage, setStage] = useState(0)
  const [runs, setRuns] = useState(12)
  const timers = useRef<number[]>([])

  const currentScenario = scenarios[scenario]
  const currentModel = models[model]
  const cost = useMemo(() => (currentScenario.tokens * currentModel.rate / 1000), [currentScenario, currentModel])

  const startRun = () => {
    timers.current.forEach(window.clearTimeout)
    timers.current = []
    setStage(1)
    ;[2, 3, 4, 5].forEach((nextStage, index) => {
      timers.current.push(window.setTimeout(() => {
        setStage(nextStage)
        if (nextStage === 5) setRuns((value) => value + 1)
      }, 650 * (index + 1)))
    })
  }

  useEffect(() => () => timers.current.forEach(window.clearTimeout), [])

  const flowSteps = [
    { label: '学生请求', detail: currentScenario.short },
    { label: '身份与额度', detail: '项目 Key 已通过' },
    { label: '模型路由', detail: currentModel.name },
    { label: '计量与追溯', detail: `${currentScenario.tokens.toLocaleString()} tokens` },
    { label: '返回结果', detail: '带请求编号' },
  ]

  return (
    <div className="simulator reveal">
      <div className="simulator-header">
        <div>
          <span className="mini-label">交互演示</span>
          <h3>跑一笔真实的模型请求</h3>
        </div>
        <span className="demo-chip">模拟数据</span>
      </div>

      <div className="simulator-controls">
        <div className="control-group">
          <span>选择场景</span>
          <div className="segmented">
            {(Object.keys(scenarios) as ScenarioKey[]).map((key) => (
              <button key={key} className={scenario === key ? 'active' : ''} onClick={() => { setScenario(key); setStage(0) }} type="button">
                {scenarios[key].name}
              </button>
            ))}
          </div>
        </div>
        <div className="control-group">
          <span>选择模型</span>
          <div className="model-options">
            {(Object.keys(models) as ModelKey[]).map((key) => (
              <button key={key} className={model === key ? 'active' : ''} onClick={() => { setModel(key); setStage(0) }} type="button">
                <i className={`model-dot ${key}`} />
                {models[key].name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={`request-panel ${stage > 0 ? 'running' : ''}`}>
        <div className="request-prompt">
          <span className="terminal-sign">›</span>
          <p>{currentScenario.prompt}</p>
          <span className="request-budget">{currentScenario.budget}</span>
        </div>

        <div className="request-flow">
          {flowSteps.map((item, index) => {
            const stepNumber = index + 1
            const done = stage >= stepNumber
            const active = stage + 1 === stepNumber
            return (
              <div className={`request-step ${done ? 'done' : ''} ${active ? 'active' : ''}`} key={item.label}>
                <div className="request-step-top">
                  <span>{done ? <CheckIcon /> : String(stepNumber).padStart(2, '0')}</span>
                  {index < flowSteps.length - 1 && <i />}
                </div>
                <b>{item.label}</b>
                <small>{done || active ? item.detail : '等待执行'}</small>
              </div>
            )
          })}
        </div>

        <div className="request-summary">
          <div>
            <span>本次路由</span>
            <strong>{currentModel.group}</strong>
          </div>
          <div>
            <span>上游来源</span>
            <strong>{currentModel.provider}</strong>
          </div>
          <div>
            <span>预计首字</span>
            <strong>{currentModel.latency}</strong>
          </div>
          <div>
            <span>估算费用</span>
            <strong className="cost">¥{cost.toFixed(4)}</strong>
          </div>
          <div className="run-cell">
            <button type="button" className="primary-button small" onClick={startRun}>
              {stage > 0 && stage < 5 ? '路由中…' : stage === 5 ? '再跑一次' : '运行请求'} <ArrowIcon />
            </button>
            <small>已演示 {runs} 笔</small>
          </div>
        </div>
      </div>
    </div>
  )
}

function LifecycleSection({ active, setActive }: { active: PhaseKey; setActive: (key: PhaseKey) => void }) {
  const phase = phases[active]
  return (
    <div className="lifecycle-layout reveal">
      <div className="phase-tabs" role="tablist" aria-label="模型服务生命周期">
        {(Object.keys(phases) as PhaseKey[]).map((key) => {
          const item = phases[key]
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active === key}
              className={active === key ? 'active' : ''}
              onClick={() => setActive(key)}
            >
              <span>{item.index}</span>
              <div>
                <b>{item.kicker} / {item.title}</b>
                <small>{item.summary}</small>
              </div>
              <ArrowIcon />
            </button>
          )
        })}
      </div>

      <div className="phase-panel" role="tabpanel">
        <div className="phase-copy">
          <span className="phase-number">{phase.index}</span>
          <span className="mini-label">{phase.kicker} · {phase.title}</span>
          <h3>{phase.summary}</h3>
          <p>{phase.detail}</p>
          <div className="phase-metric">
            <strong>{phase.metric}</strong>
            <span>{phase.metricLabel}</span>
          </div>
        </div>
        <div className="phase-visual">
          <div className="phase-visual-top">
            <span>PROCESS / {phase.title}</span>
            <i className="pulse-dot" />
          </div>
          <div className="phase-steps">
            {phase.steps.map((step, index) => (
              <div className={`phase-row ${step.state}`} key={step.label}>
                <span className="phase-check">{step.state === 'done' ? <CheckIcon /> : String(index + 1).padStart(2, '0')}</span>
                <div>
                  <b>{step.label}</b>
                  <small>{step.value}</small>
                </div>
                <em>{step.state === 'done' ? 'PASS' : step.state === 'live' ? 'LIVE' : 'NEXT'}</em>
              </div>
            ))}
          </div>
          <div className="phase-footer">
            <span>权限约束</span><span>成本约束</span><span>可追溯</span>
          </div>
        </div>
      </div>
    </div>
  )
}

function SchoolUsageDashboard() {
  const [college, setCollege] = useState('全部院系')
  const [range, setRange] = useState<RangeKey>('month')
  const [query, setQuery] = useState('')
  const scale = range === 'month' ? 1 : 0.232

  const rows = useMemo(() => classUsage.filter((row) => {
    const collegeMatch = college === '全部院系' || row.college === college
    const text = `${row.className} ${row.major} ${row.model}`.toLowerCase()
    return collegeMatch && text.includes(query.trim().toLowerCase())
  }), [college, query])

  const totals = useMemo(() => rows.reduce((acc, row) => ({
    users: acc.users + row.users,
    requests: acc.requests + row.requests,
    tokens: acc.tokens + row.tokens,
    cost: acc.cost + row.cost,
    weightedSuccess: acc.weightedSuccess + row.success * row.requests,
    requestWeight: acc.requestWeight + row.requests,
  }), { users: 0, requests: 0, tokens: 0, cost: 0, weightedSuccess: 0, requestWeight: 0 }), [rows])

  const collegeTotals = useMemo(() => schoolColleges.slice(1).map((name) => ({
    name,
    value: rows.filter((row) => row.college === name).reduce((sum, row) => sum + row.tokens, 0),
  })).sort((a, b) => b.value - a.value), [rows])
  const maxCollege = Math.max(...collegeTotals.map((item) => item.value), 1)
  const tokenText = totals.tokens * scale >= 1000 ? `${(totals.tokens * scale / 1000).toFixed(2)}B` : `${(totals.tokens * scale).toFixed(1)}M`

  return (
    <div className="school-dashboard reveal">
      <div className="school-dashboard-head">
        <div>
          <span className="school-kicker">湖北交通职业技术学院 · 教学单位用量演示</span>
          <h3>院系与班级模型使用看板</h3>
          <p>按学校公开院系与专业名称生成用于方案演示的用量标签。所有数字均为模拟数据，不代表学校真实业务。</p>
        </div>
        <div className="range-switch pale">
          <button type="button" className={range === 'week' ? 'active' : ''} onClick={() => setRange('week')}>近 7 天</button>
          <button type="button" className={range === 'month' ? 'active' : ''} onClick={() => setRange('month')}>近 30 天</button>
        </div>
      </div>

      <div className="data-disclaimer">
        <span>DEMO DATA</span>
        <p>2026-11-03 至 2026-12-02 · 模拟院系 / 班级标签 · 不含真实师生姓名与账号</p>
        <b>仅供方案评审</b>
      </div>

      <div className="school-kpis">
        <div><span>覆盖班级</span><strong>{rows.length}</strong><small>6 个二级学院</small></div>
        <div><span>活跃学生</span><strong>{(totals.users * scale).toFixed(0)}</strong><small>按班级累计</small></div>
        <div><span>模型请求</span><strong>{(totals.requests * scale / 10000).toFixed(1)}<i>万</i></strong><small>成功计量请求</small></div>
        <div><span>Token 用量</span><strong>{tokenText}</strong><small>输入 + 输出</small></div>
        <div><span>模拟成本</span><strong>¥{(totals.cost * scale).toFixed(0)}</strong><small>用于预算演示</small></div>
        <div><span>平均成功率</span><strong>{(totals.requestWeight ? totals.weightedSuccess / totals.requestWeight : 0).toFixed(1)}<i>%</i></strong><small>按请求加权</small></div>
      </div>

      <div className="school-dashboard-grid">
        <div className="college-chart">
          <div className="school-panel-title"><span>院系用量分布</span><small>TOKEN / {range === 'month' ? '30 DAYS' : '7 DAYS'}</small></div>
          <div className="horizontal-bars">
            {collegeTotals.map((item, index) => (
              <div className="college-bar-row" key={item.name}>
                <span>{item.name}</span>
                <div><i style={{ width: `${Math.max((item.value / maxCollege) * 100, 3)}%`, animationDelay: `${index * 70}ms` }} /></div>
                <b>{((item.value * scale) / 1000).toFixed(2)}B</b>
              </div>
            ))}
          </div>
        </div>
        <div className="school-insight-panel">
          <div className="school-panel-title"><span>模型结构与状态</span><small>MODEL MIX</small></div>
          <div className="model-donut" aria-label="模拟模型使用占比"><span><b>62%</b><small>国产模型</small></span></div>
          <div className="mini-legend">
            <span><i className="legend-teal" />Qwen 3.5 <b>36%</b></span>
            <span><i className="legend-lime" />DeepSeek V4.1 <b>26%</b></span>
            <span><i className="legend-amber" />GPT-6.2 <b>23%</b></span>
            <span><i className="legend-gray" />其他模型 <b>15%</b></span>
          </div>
          <div className="health-summary"><span><i className="status-dot green" /> 网关正常</span><b>99.2%</b></div>
        </div>
      </div>

      <div className="usage-filterbar">
        <div>
          <span>院系筛选</span>
          <select value={college} onChange={(event) => setCollege(event.target.value)} aria-label="按院系筛选">
            {schoolColleges.map((name) => <option key={name}>{name}</option>)}
          </select>
        </div>
        <label>
          <span>搜索班级或专业</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="例如：人工智能技术应用" />
        </label>
        <span className="filter-result">显示 {rows.length} 个班级</span>
      </div>

      <div className="school-table-wrap">
        <table className="school-table">
          <thead>
            <tr><th>院系</th><th>班级</th><th>活跃学生</th><th>请求 / 30天</th><th>Token / 30天</th><th>模拟成本</th><th>成功率</th><th>主要模型</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.className}>
                <td><span className="college-cell">{row.college}</span></td>
                <td><b>{row.className}</b><small>{row.major}</small></td>
                <td>{row.users}</td>
                <td>{row.requests.toLocaleString()}</td>
                <td><strong>{(row.tokens * scale).toFixed(1)}M</strong></td>
                <td>¥{(row.cost * scale).toFixed(0)}</td>
                <td><span className={`success-rate ${row.success < 98.8 ? 'warn' : ''}`}>{row.success.toFixed(1)}%</span></td>
                <td><span className="model-pill">{row.model}</span><small className="positive">↑ {row.trend}%</small></td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <div className="empty-table">没有匹配的班级，请更换筛选条件。</div>}
      </div>
      <p className="source-caption">院系名称参考：<a href="https://www.hbctc.edu.cn/xxgk/xxjj.htm" target="_blank" rel="noreferrer">湖北交通职业技术学院官方学校概况</a>。本演示覆盖六个学生二级学院；公共课部、马克思主义学院、继续教育学院不虚构学生班级数据。班级名称与用量均为模拟。</p>
    </div>
  )
}

function TechStackSection() {
  const [mode, setMode] = useState<StackMode>('current')
  const stack = mode === 'current' ? currentStack : futureStack
  return (
    <div className="tech-stack reveal">
      <div className="stack-switch" role="tablist" aria-label="技术栈阶段">
        <button type="button" role="tab" aria-selected={mode === 'current'} className={mode === 'current' ? 'active' : ''} onClick={() => setMode('current')}>
          <span>现在</span><b>当前技术栈</b><small>已经验证的服务底座</small>
        </button>
        <button type="button" role="tab" aria-selected={mode === 'future'} className={mode === 'future' ? 'active' : ''} onClick={() => setMode('future')}>
          <span>未来</span><b>校园算力技术栈</b><small>学校落地时需要补齐的能力</small>
        </button>
      </div>
      <div className="stack-panel">
        <div className="stack-panel-head">
          <div><span className="mini-label">{mode === 'current' ? 'AS BUILT' : 'TARGET ARCHITECTURE'}</span><h3>{mode === 'current' ? '现有系统由什么组成' : '未来系统要增加什么'}</h3></div>
          <span className={`stack-state ${mode}`}>{mode === 'current' ? '已实现' : '规划 / 待接入'}</span>
        </div>
        <div className="stack-rows">
          {stack.map((item, index) => (
            <div className="stack-row" key={item.layer}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <b>{item.layer}</b>
              <div>{item.items.map((tech) => <em key={tech}>{tech}</em>)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function TeachingDocs() {
  const [active, setActive] = useState<DocKey>('student')
  const doc = teachingDocs[active]
  return (
    <div className="docs-layout reveal">
      <div className="docs-tabs" role="tablist" aria-label="项目教学文档">
        {(Object.keys(teachingDocs) as DocKey[]).map((key, index) => (
          <button type="button" role="tab" aria-selected={active === key} className={active === key ? 'active' : ''} onClick={() => setActive(key)} key={key}>
            <span>{String(index + 1).padStart(2, '0')}</span>
            <div><b>{teachingDocs[key].label}</b><small>{teachingDocs[key].title}</small></div>
            <ArrowIcon />
          </button>
        ))}
      </div>
      <div className="doc-content" role="tabpanel">
        <div className="doc-heading"><span className="mini-label">{doc.label} / 操作说明</span><h3>{doc.title}</h3><p>{doc.intro}</p></div>
        <div className="doc-main">
          <ol className="doc-steps">
            {doc.steps.map((step) => <li key={step.title}><b>{step.title}</b><p>{step.text}</p></li>)}
          </ol>
          <div className="doc-code-panel">
            <div className="code-title"><span>{doc.codeTitle}</span><i>可执行示例</i></div>
            <pre><code>{doc.code}</code></pre>
          </div>
        </div>
        <div className="trouble-list">
          <span>检查点</span>
          {doc.checks.map((check) => <div key={check}>{check}</div>)}
        </div>
      </div>
    </div>
  )
}

function Roadmap() {
  const [active, setActive] = useState(1)
  const item = roadmap[active]
  return (
    <div className="roadmap reveal">
      <div className="roadmap-tabs">
        {roadmap.map((route, index) => (
          <button type="button" key={route.label} className={active === index ? 'active' : ''} onClick={() => setActive(index)}>
            <span>{String(index + 1).padStart(2, '0')}</span>
            <div><b>{route.label}</b><small>{route.tag}</small></div>
          </button>
        ))}
      </div>
      <div className="roadmap-stage">
        <div className="roadmap-copy">
          <span className="mini-label">{item.tag} · {item.label}</span>
          <h3>{item.title}</h3>
          <p>{item.text}</p>
          <div className="roadmap-nodes">
            {item.nodes.map((node, index) => (
              <div key={node}><span>{index + 1}</span>{node}</div>
            ))}
          </div>
        </div>
        <div className={`roadmap-visual phase-${active}`}>
          <div className="layer-label">统一运营层</div>
          <div className="layer-row">
            <span>校园身份</span><span>课程配额</span><span>审批流</span><span>审计留痕</span>
          </div>
          <div className="layer-label">模型算力层</div>
          <div className="layer-row secondary">
            <span>官方 API</span><span>校园 GPU</span><span>推理调度</span><span>模型评测</span>
          </div>
          <div className="data-beam"><i /><i /><i /></div>
          <div className="core-stack"><BrandMark /><b>校算通</b><small>统一控制面</small></div>
        </div>
      </div>
    </div>
  )
}

function App() {
  const [activePhase, setActivePhase] = useState<PhaseKey>('collect')
  const [progress, setProgress] = useState(0)
  const phasePaused = useRef(false)

  useEffect(() => {
    const onScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight
      setProgress(total > 0 ? window.scrollY / total : 0)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) entry.target.classList.add('is-visible')
      })
    }, { threshold: 0.13 })
    document.querySelectorAll('.reveal').forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const keys: PhaseKey[] = ['collect', 'admit', 'operate']
    const timer = window.setInterval(() => {
      if (phasePaused.current) return
      setActivePhase((current) => keys[(keys.indexOf(current) + 1) % keys.length])
    }, 6500)
    return () => window.clearInterval(timer)
  }, [])

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="site-shell">
      <div className="scroll-progress" style={{ transform: `scaleX(${progress})` }} />
      <header className="topbar">
        <a className="brand" href="#top" aria-label="校算通首页">
          <BrandMark />
          <span>校算通<small>XIAOSUANTONG</small></span>
        </a>
        <nav aria-label="主要导航">
          <a href="#understand">项目说明</a>
          <a href="#simulator">运行演示</a>
          <a href="#techstack">技术栈</a>
          <a href="#docs">教学文档</a>
          <a href="#dashboard">院系看板</a>
        </nav>
        <button type="button" className="nav-cta" onClick={() => scrollTo('docs')}>查看使用文档 <ArrowIcon /></button>
      </header>

      <main>
        <section className="hero-section section-wrap" id="top">
          <div className="hero-copy">
            <div className="eyebrow"><i /> 湖北交通职业技术学院 · 校园模型服务方案演示</div>
            <h1>
              把复杂的模型调用，<br />
              变成一张<span>清晰的算力地图</span>
            </h1>
            <p className="hero-lead">
              校算通把分散的模型账户、项目权限、调用路由、用量与费用收进一个统一入口，让课程、科研和学生项目使用同一套可治理的模型服务。
            </p>
            <div className="hero-actions">
              <button type="button" className="primary-button" onClick={() => scrollTo('simulator')}>查看完整调用链 <ArrowIcon /></button>
              <button type="button" className="text-button" onClick={() => scrollTo('docs')}>查看教学文档 <span>↘</span></button>
            </div>
            <div className="hero-proof">
              <div><strong>01</strong><span>统一模型入口</span></div>
              <div><strong>02</strong><span>按班级与项目授权</span></div>
              <div><strong>03</strong><span>全链路可追溯</span></div>
            </div>
          </div>
          <div className="hero-visual">
            <div className="ambient-orbit orbit-one" />
            <div className="ambient-orbit orbit-two" />
            <HeroConsole />
          </div>
        </section>

        <section className="signal-strip" aria-label="项目核心价值">
          <span>不是再做一个聊天框</span>
          <i />
          <strong>而是管理模型服务从接入到结算的完整链路</strong>
          <span>渠道 · 权限 · 路由 · 计量 · 复盘</span>
        </section>

        <section className="section-wrap understand-section" id="understand">
          <div className="section-intro reveal">
            <span className="section-index">01 / ONE LINK</span>
            <div>
              <span className="mini-label">一句话看懂</span>
              <h2>学生只管调用，复杂度留在平台内部</h2>
              <p>不同供应商、不同协议和不同计费方式被统一收进一个入口，再按课程和项目边界发放。</p>
            </div>
          </div>

          <div className="value-flow reveal">
            <div className="value-node source">
              <small>供给侧</small>
              <b>多种模型来源</b>
              <p>官方 API · 校园模型 · 第三方服务</p>
              <div className="source-tags"><span>OpenAI</span><span>Claude</span><span>Qwen</span><span>DeepSeek</span></div>
            </div>
            <div className="value-connector"><i /><span>统一接入</span></div>
            <div className="value-node core">
              <BrandMark />
              <small>控制面</small>
              <b>校算通网关</b>
              <p>鉴权 · 选路 · 协议适配 · 计量</p>
            </div>
            <div className="value-connector"><i /><span>按权限分发</span></div>
            <div className="value-node consumer">
              <small>使用侧</small>
              <b>课程与项目</b>
              <p>一个项目 Key · 一套清晰账单</p>
              <div className="consumer-avatars"><span>课</span><span>研</span><span>创</span></div>
            </div>
          </div>

          <div className="three-outcomes reveal">
            <article><span>效率</span><h3>接入从多套配置变成一次接入</h3><p>兼容 OpenAI、Claude、Gemini 与常见 SDK，项目不因换模型重写业务。</p></article>
            <article><span>治理</span><h3>谁能用、能用什么、用多少都有边界</h3><p>课程、课题组和个人实验获得独立 Key、模型范围、额度与有效期。</p></article>
            <article><span>运营</span><h3>费用不再只看到总账单</h3><p>每一笔请求都能追到项目、模型、渠道、Token、延迟与上游尝试。</p></article>
          </div>

          <div className="fact-grid reveal">
            {projectFacts.map((fact) => (
              <article key={fact.tag}><span>{fact.tag}</span><h3>{fact.title}</h3><p>{fact.text}</p></article>
            ))}
          </div>

          <div className="mapping-block reveal">
            <div className="mapping-title"><div><span className="mini-label">PPT 内容映射</span><h3>网页保留了 PPT 的业务主线，也补上了技术边界</h3></div><p>每一项都可以在后续正文中找到对应演示，不把规划能力写成已经完成。</p></div>
            <div className="mapping-grid">
              {pptMappings.map((item) => (
                <article key={item.label}>
                  <span>{item.label}</span>
                  <b>{item.title}</b>
                  <p>{item.detail}</p>
                  <em className={item.status === '已具备' ? 'ready' : item.status === '定制验证' ? 'verified' : 'planned'}>{item.status}</em>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section-wrap simulator-section" id="simulator">
          <div className="section-intro reveal">
            <span className="section-index">02 / LIVE FLOW</span>
            <div>
              <span className="mini-label">直接演示</span>
              <h2>从学生提问到账单，发生了什么？</h2>
              <p>切换场景与模型，点击运行。页面会沿着真实网关的关键环节逐步演示。</p>
            </div>
          </div>
          <RequestSimulator />
        </section>

        <section
          className="section-wrap lifecycle-section"
          id="lifecycle"
          onMouseEnter={() => { phasePaused.current = true }}
          onMouseLeave={() => { phasePaused.current = false }}
        >
          <div className="section-intro reveal">
            <span className="section-index">03 / LIFECYCLE</span>
            <div>
              <span className="mini-label">收 · 纳 · 管</span>
              <h2>三个动作，覆盖模型服务全生命周期</h2>
              <p>围绕渠道准入、项目授权和运行追账，把 PPT 的“收、纳、管”三条主线转成可点击流程。</p>
            </div>
          </div>
          <LifecycleSection active={activePhase} setActive={setActivePhase} />
        </section>

        <section className="section-wrap techstack-section" id="techstack">
          <div className="section-intro reveal">
            <span className="section-index">04 / TECH STACK</span>
            <div>
              <span className="mini-label">技术栈</span>
              <h2>现在有什么，未来还要补什么</h2>
              <p>当前系统是模型 API 网关与运营控制面；未来校园版本需要增加统一身份、GPU 接入、推理调度和质量治理。</p>
            </div>
          </div>
          <TechStackSection />
        </section>

        <section className="section-wrap docs-section" id="docs">
          <div className="section-intro reveal">
            <span className="section-index">05 / FIELD GUIDE</span>
            <div>
              <span className="mini-label">教学文档</span>
              <h2>学生、管理员和计费人员都能照着操作</h2>
              <p>把 PPT 里的操作步骤写成可执行说明，覆盖接入、渠道验收、请求验证和费用追溯。</p>
            </div>
          </div>
          <TeachingDocs />
        </section>

        <section className="section-wrap roadmap-section" id="roadmap">
          <div className="section-intro reveal">
            <span className="section-index">06 / ROADMAP</span>
            <div>
              <span className="mini-label">建设路线</span>
              <h2>从模型 API 网关，走向校园算力运营平台</h2>
              <p>当前底座、校园试点和未来算力层分开表达，每一步都有明确的建设内容与验收边界。</p>
            </div>
          </div>
          <Roadmap />
        </section>

        <section className="section-wrap dashboard-section" id="dashboard">
          <div className="section-intro reveal">
            <span className="section-index">07 / CAMPUS DASHBOARD</span>
            <div>
              <span className="mini-label">院系与班级看板</span>
              <h2>把模型使用量落到院系、专业和班级</h2>
              <p>按学校公开的六大学院名称构建演示口径，支持院系筛选、班级搜索、模型成本与成功率的统一查看。</p>
            </div>
          </div>
          <SchoolUsageDashboard />
        </section>

        <section className="boundary-section" id="boundary">
          <div className="section-wrap boundary-grid">
            <div className="boundary-copy reveal">
              <span className="section-index">08 / SCOPE & EVIDENCE</span>
              <span className="mini-label">真实边界</span>
              <h2>先把今天说明白，未来才可信</h2>
              <p>当前已经验证模型 API 网关、项目 Key、权限拒绝、调用日志与计费核账；校园统一身份、GPU 调度和质量评测属于下一阶段建设。</p>
              <a className="source-link" href="https://api.jianbao.online/" target="_blank" rel="noreferrer">查看现有 JianbaoAPI 底座 <ArrowIcon /></a>
            </div>
            <div className="boundary-cards reveal">
              <div className="boundary-card active">
                <span className="boundary-badge">已具备</span>
                <h3>模型服务控制面</h3>
                <ul><li>多渠道接入与协议适配</li><li>项目 Key 与模型权限</li><li>用量、费用与请求日志</li></ul>
              </div>
              <div className="boundary-card future">
                <span className="boundary-badge">下一阶段</span>
                <h3>校园算力运营层</h3>
                <ul><li>统一身份与课程名单</li><li>GPU 节点与推理调度</li><li>模型质量与合规评估</li></ul>
              </div>
            </div>
          </div>
        </section>

        <section className="section-wrap final-cta reveal">
          <div>
            <span className="mini-label">校算通 · 校园模型服务底座</span>
            <h2>让每个项目都能用上模型，<br />让每一份算力都看得见。</h2>
          </div>
          <div className="final-actions">
            <button type="button" className="primary-button light" onClick={() => scrollTo('docs')}>查看完整教学文档 <ArrowIcon /></button>
            <button type="button" className="text-button light" onClick={() => scrollTo('top')}>返回顶部 ↑</button>
          </div>
        </section>
      </main>

      <footer>
        <div className="brand footer-brand"><BrandMark /><span>校算通<small>XIAOSUANTONG</small></span></div>
        <p>本页为方案展示，图表与请求日志使用模拟数据；现有技术底座参考 JianbaoAPI / New API。</p>
        <span>2026 · MODEL SERVICE LIFECYCLE</span>
      </footer>
    </div>
  )
}

export default App
