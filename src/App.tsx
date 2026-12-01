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

function LeadershipDashboard() {
  const [range, setRange] = useState<RangeKey>('week')
  const data = range === 'week' ? [42, 48, 45, 61, 58, 72, 69, 84, 78, 92, 88, 96, 91, 100] : [31, 36, 42, 39, 51, 55, 63, 59, 74, 78, 71, 87, 92, 96]
  return (
    <div className="dashboard reveal">
      <div className="dashboard-header">
        <div>
          <span className="mini-label">领导驾驶舱</span>
          <h3>把“用了多少、花到哪里、是否稳定”变成同一张图</h3>
        </div>
        <div className="range-switch">
          <button type="button" className={range === 'week' ? 'active' : ''} onClick={() => setRange('week')}>近 7 天</button>
          <button type="button" className={range === 'month' ? 'active' : ''} onClick={() => setRange('month')}>近 30 天</button>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="usage-chart">
          <div className="chart-top">
            <div>
              <span>项目用量趋势</span>
              <strong>{range === 'week' ? '1.84B' : '7.26B'} <small>tokens</small></strong>
            </div>
            <span className="trend-up">↑ 18.6%</span>
          </div>
          <div className="bar-chart" aria-label="项目用量趋势柱状图">
            {data.map((value, index) => (
              <div className="bar-column" key={index}>
                <i style={{ height: `${value}%`, animationDelay: `${index * 45}ms` }} />
              </div>
            ))}
          </div>
          <div className="chart-axis"><span>课程 A</span><span>科研实验</span><span>个人开发</span><span>今日</span></div>
        </div>

        <div className="health-card">
          <span>系统健康度</span>
          <div className="health-ring">
            <div><strong>99.2</strong><small>%</small></div>
          </div>
          <ul>
            <li><span><i className="status-dot green" /> 主通道</span><b>正常</b></li>
            <li><span><i className="status-dot lime" /> 校园节点</span><b>正常</b></li>
            <li><span><i className="status-dot amber" /> 预算阈值</span><b>78%</b></li>
          </ul>
        </div>

        <div className="model-ranking">
          <div className="panel-label">模型使用占比</div>
          {[
            ['Qwen 3.5', 42, 'course'],
            ['DeepSeek V4.1', 31, 'deepseek'],
            ['GPT-6.2', 19, 'gpt'],
            ['其他', 8, 'other'],
          ].map(([name, value, type]) => (
            <div className="model-bar" key={String(name)}>
              <span>{name}</span>
              <div><i className={`fill ${type}`} style={{ width: `${value}%` }} /></div>
              <b>{value}%</b>
            </div>
          ))}
        </div>

        <div className="cost-card">
          <span>本月预估成本</span>
          <strong>¥ 3,860</strong>
          <small>较上月下降 11.4%</small>
          <div className="cost-progress"><i /></div>
          <div className="cost-footer"><span>已使用 64%</span><span>预算 ¥6,000</span></div>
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
          <a href="#understand">看懂项目</a>
          <a href="#lifecycle">全生命周期</a>
          <a href="#dashboard">运营视图</a>
          <a href="#roadmap">未来方向</a>
        </nav>
        <button type="button" className="nav-cta" onClick={() => scrollTo('simulator')}>体验一笔调用 <ArrowIcon /></button>
      </header>

      <main>
        <section className="hero-section section-wrap" id="top">
          <div className="hero-copy">
            <div className="eyebrow"><i /> 校园模型服务 · 方案演示</div>
            <h1>
              把复杂的模型调用，<br />
              变成一张<span>清晰的算力地图</span>
            </h1>
            <p className="hero-lead">
              校算通连接模型、项目与人。学生一把 Key 使用授权模型，管理者从同一条链路完成准入、分配、计量和追溯。
            </p>
            <div className="hero-actions">
              <button type="button" className="primary-button" onClick={() => scrollTo('simulator')}>查看一笔请求 <ArrowIcon /></button>
              <button type="button" className="text-button" onClick={() => scrollTo('boundary')}>先看真实边界 <span>↘</span></button>
            </div>
            <div className="hero-proof">
              <div><strong>01</strong><span>统一入口</span></div>
              <div><strong>02</strong><span>按项目授权</span></div>
              <div><strong>03</strong><span>每次可追溯</span></div>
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
              <p>PPT 的主线没有被改掉，而是变成可持续演示的交互流程。</p>
            </div>
          </div>
          <LifecycleSection active={activePhase} setActive={setActivePhase} />
        </section>

        <section className="section-wrap dashboard-section" id="dashboard">
          <div className="section-intro reveal">
            <span className="section-index">04 / CONTROL ROOM</span>
            <div>
              <span className="mini-label">一眼决策</span>
              <h2>领导真正需要看的，是可用、可控、可算账</h2>
              <p>把技术活动翻译成运营指标：项目消耗、模型占比、成功率和预算。</p>
            </div>
          </div>
          <LeadershipDashboard />
        </section>

        <section className="section-wrap roadmap-section" id="roadmap">
          <div className="section-intro reveal">
            <span className="section-index">05 / ROADMAP</span>
            <div>
              <span className="mini-label">技术方向</span>
              <h2>从 API 网关，走向校园算力运营平台</h2>
              <p>每一步都有清楚的输入、边界和验收方式，避免把未来规划说成当前已完成。</p>
            </div>
          </div>
          <Roadmap />
        </section>

        <section className="boundary-section" id="boundary">
          <div className="section-wrap boundary-grid">
            <div className="boundary-copy reveal">
              <span className="section-index">06 / REALITY CHECK</span>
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
            <button type="button" className="primary-button light" onClick={() => scrollTo('simulator')}>重新演示一笔请求 <ArrowIcon /></button>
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
