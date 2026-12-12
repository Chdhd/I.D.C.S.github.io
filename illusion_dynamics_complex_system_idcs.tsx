import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Activity,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Cpu,
  Atom,
  Layers,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  Lock,
  Unlock,
  Sliders,
  Terminal,
  BookOpen,
  Zap,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Radio,
  Eye,
  DollarSign,
  BarChart3,
  Flame,
  Info,
  X,
  Users,
  UserPlus,
  Mail,
  Phone,
  Search,
  Send,
  Trash2,
  Edit3,
  Check
} from 'lucide-react';

// ============================================================================
// MATHEMATICAL & PHYSICS SIMULATION UTILITIES
// ============================================================================

// Gaussian PDF helper
const gaussianPdf = (x, mu, sigma) => {
  const s = Math.max(0.05, sigma);
  const coeff = 1 / (s * Math.sqrt(2 * Math.PI));
  const exponent = -0.5 * Math.pow((x - mu) / s, 2);
  return coeff * Math.exp(exponent);
};

// Bimodal / Ising Herding PDF helper (captures criticality & tail clustering)
const isingPdf = (x, coupling, magnetization, baseSigma) => {
  if (coupling < 0.65) {
    // Disordered / paramagnetic phase -> concentrated near magnetization
    return gaussianPdf(x, magnetization * 0.8, baseSigma * (1 + coupling * 0.4));
  }
  // Ordered / ferromagnetic herding phase -> bifurcates into bimodal consensus tails
  const split = Math.min(2.4, (coupling - 0.55) * 3.2);
  const wPos = 0.5 + 0.45 * Math.tanh(magnetization * 2);
  const wNeg = 1 - wPos;
  const s = Math.max(0.22, baseSigma * 0.65);
  return wPos * gaussianPdf(x, split, s) + wNeg * gaussianPdf(x, -split, s);
};

// Path-Integral Jump Diffusion PDF (mixture of core Gaussian + fat-tailed jump wings)
const pathIntegralJumpPdf = (x, mu, sigma, jumpIntensity) => {
  const core = (1 - jumpIntensity) * gaussianPdf(x, mu, sigma * 0.85);
  const leftJump = (jumpIntensity * 0.55) * gaussianPdf(x, mu - 1.65, sigma * 1.45);
  const rightJump = (jumpIntensity * 0.45) * gaussianPdf(x, mu + 1.55, sigma * 1.45);
  return core + leftJump + rightJump;
};

// Compute discretized KL Divergence D_KL(P || Q) over grid X
const computeKLDivergence = (pArr, qArr, dx) => {
  let kl = 0;
  const eps = 1e-8;
  for (let i = 0; i < pArr.length; i++) {
    const p = Math.max(eps, pArr[i]);
    const q = Math.max(eps, qArr[i]);
    kl += p * Math.log(p / q) * dx;
  }
  return Math.max(0, kl);
};

// Generate pseudo-cryptographic SHA-256 style hex hash
const generateStateHash = (tick, seedVal) => {
  let h1 = 0xdeadbeef ^ tick;
  let h2 = 0x41c6ce57 ^ Math.floor(seedVal * 100000);
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `0x${part1}${part2}`.toUpperCase();
};

// Grid points for probability density evaluation (-4 to +4 sigma returns)
const X_GRID = Array.from({ length: 81 }, (_, i) => -4 + i * 0.1);
const DX = 0.1;

// Scenario definitions
const SCENARIOS = {
  NORMAL: {
    id: 'NORMAL',
    name: 'Normal Market Regime',
    shortName: 'Normal Regime',
    badge: 'STABLE EQUILIBRIUM',
    color: 'emerald',
    description: 'Low QBER (<3%), high Bell-pair teleportation fidelity (>0.96), stable Langevin mean-reverting diffusion, and strong model consensus.',
  },
  EAVESDROPPER: {
    id: 'EAVESDROPPER',
    name: 'Eavesdropper / Data Tamper Attack',
    shortName: 'QKD Tamper Attack',
    badge: 'SECURITY BREACH',
    color: 'crimson',
    description: 'Adversarial intercept-resend on SRC-GAMMA spikes QBER > 11% (BB84 limit) and degrades teleportation fidelity < 0.90, triggering quarantine & hash rollback.',
  },
  PHASE_TRANSITION: {
    id: 'PHASE_TRANSITION',
    name: 'Phase Transition / Herding Crash',
    shortName: 'Herding Criticality',
    badge: 'CRITICAL SLOWING',
    color: 'amber',
    description: 'Ising social coupling approaches critical point J_c; variance, susceptibility χ, and lag-1 autocorrelation surge prior to liquidity cascade.',
  },
  MODEL_AMBIGUITY: {
    id: 'MODEL_AMBIGUITY',
    name: 'Model Ambiguity / Regime Divergence',
    shortName: 'Entropy Divergence',
    badge: 'HIGH ENTROPY S',
    color: 'violet',
    description: 'Competing physical interpretations diverge sharply; Gibbs weight entropy S approaches ln(3), spiking KL divergence and Illusion Index.',
  },
  REFLEXIVE_LOOP: {
    id: 'REFLEXIVE_LOOP',
    name: 'Reflexive Back-Action Loop',
    shortName: 'Reflexive Feedback',
    badge: 'BACK-ACTION FLAG',
    color: 'cyan',
    description: 'Execution footprint distorts the observed orderbook distribution P_obs, creating self-referential measurement feedback.',
  },
};

const CONTROL_LOOP_STEPS = [
  { id: 1, label: 'Ingest & QKD Auth', desc: 'Verify BB84 QBER, PQC sig & hash chain' },
  { id: 2, label: 'Physics Ensembles', desc: 'Evolve Langevin, Ising & Path-Integral PDFs' },
  { id: 3, label: 'Gibbs Weighting', desc: 'Update w_m ∝ exp(-β·L_m), F, S, χ' },
  { id: 4, label: 'Illusion Gap I_s', desc: 'Compute D_KL + λ₁·QBER + λ₂(1-F) + λ₃·S' },
  { id: 5, label: 'Client Registry', desc: 'Map I_s to subscriber exposure & alert rules' },
  { id: 6, label: 'Financial Engine', desc: 'Evaluate VoI_s, Illusion Cost C_s & CVaR' },
  { id: 7, label: 'Guardrail & Log', desc: 'Quarantine, hash rollback & dispatch alerts' },
];

const INITIAL_CUSTOMERS = [
  {
    id: 'CUST-01',
    user_name: '@elena_vance',
    email: 'elena.vance@aetherquant.io',
    phone: '+1 (415) 890-3412',
    tier: 'Institutional Prime',
    sourceId: 'SRC-ALPHA',
    exposureM: 18.5,
    alertThreshold: 0.95,
    alertsSent: 1,
    lastAlertStatus: 'NOMINAL',
  },
  {
    id: 'CUST-02',
    user_name: '@marcus_chen',
    email: 'm.chen@helioscap.com',
    phone: '+1 (212) 644-9180',
    tier: 'Hedge Desk',
    sourceId: 'SRC-GAMMA',
    exposureM: 14.0,
    alertThreshold: 0.85,
    alertsSent: 2,
    lastAlertStatus: 'NOMINAL',
  },
  {
    id: 'CUST-03',
    user_name: '@sara_mekonnen',
    email: 'sara@abyssinia-alpha.et',
    phone: '+251 911 482 910',
    tier: 'Sovereign Macro',
    sourceId: 'SRC-BETA',
    exposureM: 12.0,
    alertThreshold: 1.05,
    alertsSent: 0,
    lastAlertStatus: 'NOMINAL',
  },
  {
    id: 'CUST-04',
    user_name: '@devon_kline',
    email: 'dkline@vanguard-sys.org',
    phone: '+44 20 7946 0821',
    tier: 'Quant Execution',
    sourceId: 'SRC-GAMMA',
    exposureM: 9.5,
    alertThreshold: 0.80,
    alertsSent: 1,
    lastAlertStatus: 'NOMINAL',
  },
  {
    id: 'CUST-05',
    user_name: '@priya_nair',
    email: 'priya.nair@meridianfund.sg',
    phone: '+65 6789 2340',
    tier: 'Multi-Strat Alpha',
    sourceId: 'SRC-ALPHA',
    exposureM: 11.0,
    alertThreshold: 0.90,
    alertsSent: 0,
    lastAlertStatus: 'NOMINAL',
  },
];

// ============================================================================
// SPARKLINE SVG COMPONENT
// ============================================================================
const Sparkline = ({ data, color = '#10b981', height = 32, threshold = null, minVal = null, maxVal = null }) => {
  if (!data || data.length < 2) return <div style={{ height }} className="w-full bg-slate-900/40 rounded" />;

  const min = minVal !== null ? minVal : Math.min(...data);
  const max = maxVal !== null ? maxVal : Math.max(...data);
  const range = max - min || 1;
  const width = 160;

  const points = data
    .map((val, idx) => {
      const x = (idx / (data.length - 1)) * width;
      const y = height - ((val - min) / range) * (height - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const thresholdY =
    threshold !== null ? height - ((threshold - min) / range) * (height - 6) - 3 : null;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible" style={{ height }}>
      <defs>
        <linearGradient id={`grad-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      {thresholdY !== null && thresholdY >= 0 && thresholdY <= height && (
        <line
          x1="0"
          y1={thresholdY}
          x2={width}
          y2={thresholdY}
          stroke="#f43f5e"
          strokeWidth="1"
          strokeDasharray="3,3"
          opacity="0.7"
        />
      )}
      <polygon
        points={`0,${height} ${points} ${width},${height}`}
        fill={`url(#grad-${color.replace('#', '')})`}
      />
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
};

// ============================================================================
// DISTRIBUTION COMPARISON CHART (LAYER 1: COMPUTATIONAL PHYSICS)
// ============================================================================
const DistributionChart = ({ observedPdf, langevinPdf, isingPdfArr, pathIntegralPdf, ensemblePdf }) => {
  const width = 640;
  const height = 225;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const allVals = [...observedPdf, ...langevinPdf, ...isingPdfArr, ...pathIntegralPdf, ...ensemblePdf];
  const maxY = Math.max(0.65, ...allVals) * 1.12;

  const toPath = (arr) =>
    arr
      .map((yVal, idx) => {
        const x = padLeft + (idx / (arr.length - 1)) * plotW;
        const y = padTop + plotH - (yVal / maxY) * plotH;
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const obsPath = toPath(observedPdf);
  const obsArea = `${obsPath} L${padLeft + plotW},${padTop + plotH} L${padLeft},${padTop + plotH} Z`;
  const langPath = toPath(langevinPdf);
  const isingPath = toPath(isingPdfArr);
  const piPath = toPath(pathIntegralPdf);
  const ensPath = toPath(ensemblePdf);

  const zeroX = padLeft + plotW / 2;

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none">
        <defs>
          <linearGradient id="obsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f8fafc" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#f8fafc" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0.25, 0.5, 0.75, 1.0].map((frac, idx) => {
          const y = padTop + plotH * (1 - frac);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={y}
                x2={padLeft + plotW}
                y2={y}
                stroke="#1e293b"
                strokeWidth="1"
              />
              <text
                x={padLeft - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-500 text-[9px] font-mono"
              >
                {(maxY * frac).toFixed(2)}
              </text>
            </g>
          );
        })}

        {/* Zero return vertical axis */}
        <line
          x1={zeroX}
          y1={padTop}
          x2={zeroX}
          y2={padTop + plotH}
          stroke="#334155"
          strokeWidth="1"
          strokeDasharray="3,3"
        />

        {/* X-Axis ticks */}
        {[-4, -2, 0, 2, 4].map((tickVal) => {
          const x = padLeft + ((tickVal + 4) / 8) * plotW;
          return (
            <g key={tickVal}>
              <line
                x1={x}
                y1={padTop + plotH}
                x2={x}
                y2={padTop + plotH + 4}
                stroke="#475569"
                strokeWidth="1"
              />
              <text
                x={x}
                y={padTop + plotH + 15}
                textAnchor="middle"
                className="fill-slate-400 text-[9px] font-mono"
              >
                {tickVal > 0 ? `+${tickVal}σ` : `${tickVal}σ`}
              </text>
            </g>
          );
        })}

        {/* Observed Empirical Density (Shaded Area + Crisp White Line) */}
        <path d={obsArea} fill="url(#obsFill)" />
        <path d={obsPath} fill="none" stroke="#f8fafc" strokeWidth="2.2" />

        {/* Model 1: Langevin SDE */}
        <path d={langPath} fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeDasharray="4,2" />

        {/* Model 2: Ising Herding Lattice */}
        <path d={isingPath} fill="none" stroke="#f59e0b" strokeWidth="1.6" />

        {/* Model 3: Path-Integral Jump */}
        <path d={piPath} fill="none" stroke="#a855f7" strokeWidth="1.6" strokeDasharray="2,2" />

        {/* Gibbs Weighted Ensemble Posterior */}
        <path d={ensPath} fill="none" stroke="#10b981" strokeWidth="2.3" />
      </svg>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2 pt-1 text-[11px] font-mono border-t border-slate-800/80">
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-0.5 bg-slate-100" />
          <span className="text-slate-200">P_obs(x) Empirical</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-0.5 bg-emerald-400" />
          <span className="text-emerald-300">P_ens(x) Gibbs Posterior</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-0.5 border-t-2 border-dashed border-sky-400" />
          <span className="text-sky-300">M1: Langevin SDE</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-0.5 bg-amber-400" />
          <span className="text-amber-300">M2: Ising Lattice</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-0.5 border-t-2 border-dotted border-purple-400" />
          <span className="text-purple-300">M3: Path-Integral</span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  // Simulation playback & scenario controls
  const [isRunning, setIsRunning] = useState(true);
  const [simSpeed, setSimSpeed] = useState(1); // 1x, 2x, 4x
  const [tick, setTick] = useState(142);
  const [activeStep, setActiveStep] = useState(1);
  const [scenario, setScenario] = useState('NORMAL');
  const [showBlueprint, setShowBlueprint] = useState(false);

  // Layer 0: Data Sources (Quantum Cryptography & Provenance)
  const [sources, setSources] = useState([
    {
      id: 'SRC-ALPHA',
      name: 'L2 Orderbook Feed',
      protocol: 'BB84-QKD + ML-DSA',
      qber: 1.8,
      fidelity: 0.982,
      decoherenceRate: 0.012,
      quarantined: false,
      verifiedHash: '0x9F82C1A4E703B11D',
      lastGoodTick: 142,
      acquisitionCost: 0.14, // $M/day normalized
      baseVoI: 1.45,
    },
    {
      id: 'SRC-BETA',
      name: 'Macro & Cross-Asset',
      protocol: 'E91-Entangled + SPHINCS+',
      qber: 2.4,
      fidelity: 0.968,
      decoherenceRate: 0.018,
      quarantined: false,
      verifiedHash: '0x3D40E9B812FA609C',
      lastGoodTick: 142,
      acquisitionCost: 0.11,
      baseVoI: 1.18,
    },
    {
      id: 'SRC-GAMMA',
      name: 'Dark Pool Telemetry',
      protocol: 'BB84-QKD + Falcon-1024',
      qber: 3.1,
      fidelity: 0.954,
      decoherenceRate: 0.025,
      quarantined: false,
      verifiedHash: '0x7A15D4C2908E3F4B',
      lastGoodTick: 142,
      acquisitionCost: 0.19,
      baseVoI: 1.62,
    },
  ]);

  // Layer 2: Statistical Physics Interactive Parameters
  const [beta, setBeta] = useState(2.8); // Evidence inverse temperature β

  // Layer 3: Illusion Index Hyperparameters
  const [lambda1, setLambda1] = useState(8.5); // QBER penalty weight
  const [lambda2, setLambda2] = useState(4.2); // Teleportation infidelity penalty weight
  const [lambda3, setLambda3] = useState(0.65); // Model entropy ambiguity weight

  // Layer 4: Financial Engine Parameters
  const [exposureMillions, setExposureMillions] = useState(50); // $50M book exposure
  const [lossSensitivity, setLossSensitivity] = useState(0.042); // Sensitivity scalar

  // Layer 4 (New): Customer & Stakeholder Registry State
  const [customers, setCustomers] = useState(INITIAL_CUSTOMERS);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerSourceFilter, setCustomerSourceFilter] = useState('ALL');
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [editingCustomerId, setEditingCustomerId] = useState(null);
  const [customerFormError, setCustomerFormError] = useState('');
  const [customerForm, setCustomerForm] = useState({
    user_name: '',
    email: '',
    phone: '',
    tier: 'Institutional Prime',
    sourceId: 'SRC-ALPHA',
    exposureM: '10.0',
    alertThreshold: '0.90',
  });

  // Dynamic Physics & Telemetry State
  const [physicsState, setPhysicsState] = useState({
    obsMu: 0.04,
    obsSigma: 0.72,
    obsSkewTail: 0.08,
    isingCoupling: 0.38,
    magnetization: 0.14,
    susceptibility: 1.18,
    autocorrelation: 0.24,
    numericalErrorBudget: 0.0031,
    reflexiveIndex: 0.11,
  });

  // Historical Time-Series Buffers for Sparklines
  const [history, setHistory] = useState({
    entropy: [0.68, 0.65, 0.63, 0.61, 0.59, 0.58, 0.57, 0.55, 0.54, 0.53, 0.52, 0.51],
    freeEnergy: [-1.42, -1.44, -1.45, -1.47, -1.46, -1.48, -1.5, -1.51, -1.49, -1.52, -1.53, -1.54],
    autocorr: [0.22, 0.24, 0.23, 0.25, 0.24, 0.26, 0.25, 0.24, 0.23, 0.25, 0.24, 0.24],
    illusionAvg: [0.42, 0.41, 0.4, 0.39, 0.41, 0.38, 0.37, 0.38, 0.36, 0.37, 0.36, 0.35],
    cvar95: [1.85, 1.82, 1.84, 1.79, 1.81, 1.78, 1.76, 1.77, 1.75, 1.74, 1.76, 1.75],
  });

  // Layer 5: Alert & Reinstatement Log
  const [logs, setLogs] = useState([
    {
      id: 'init-1',
      time: '00:00:12',
      type: 'INFO',
      source: 'SYSTEM',
      message: 'IDCS Telemetry Engine initialized. No-cloning hash chain locked.',
    },
    {
      id: 'init-2',
      time: '00:01:05',
      type: 'SUCCESS',
      source: 'LAYER-0',
      message: 'Bell-pair entanglement verified across SRC-ALPHA, SRC-BETA, SRC-GAMMA (F > 0.95).',
    },
  ]);

  const lastAlertTickRef = useRef({});

  const appendLog = useCallback((type, source, message) => {
    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0];
    setLogs((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        time: timeStr,
        type,
        source,
        message,
      },
      ...prev.slice(0, 39),
    ]);
  }, []);

  // Trigger scenario switch with immediate descriptive event log
  const handleScenarioChange = (newScenario) => {
    setScenario(newScenario);
    const meta = SCENARIOS[newScenario];
    appendLog(
      newScenario === 'NORMAL' ? 'SUCCESS' : 'WARNING',
      'SCENARIO',
      `Injected regime: ${meta.name} — ${meta.badge}`
    );
  };

  // Toggle manual quarantine/reinstate on a source
  const toggleQuarantineSource = (srcId) => {
    setSources((prev) =>
      prev.map((s) => {
        if (s.id !== srcId) return s;
        const nextQ = !s.quarantined;
        if (nextQ) {
          appendLog('CRITICAL', srcId, `Manual quarantine enforced. Source weights zeroed.`);
          return { ...s, quarantined: true };
        } else {
          const freshHash = generateStateHash(tick, Math.random());
          appendLog(
            'SUCCESS',
            srcId,
            `Reinstated from verified hash ${s.verifiedHash} -> new state ${freshHash}.`
          );
          return {
            ...s,
            quarantined: false,
            qber: 2.1,
            fidelity: 0.971,
            verifiedHash: freshHash,
            lastGoodTick: tick,
          };
        }
      })
    );
  };

  // Global Reinstate Last Hash-Verified State button
  const handleGlobalReinstate = () => {
    setScenario('NORMAL');
    setSources((prev) =>
      prev.map((s, idx) => {
        const cleanHash = generateStateHash(tick, idx + 1.37);
        return {
          ...s,
          quarantined: false,
          qber: Number((1.7 + idx * 0.4).toFixed(2)),
          fidelity: Number((0.984 - idx * 0.008).toFixed(3)),
          decoherenceRate: Number((0.012 + idx * 0.004).toFixed(3)),
          verifiedHash: cleanHash,
          lastGoodTick: tick,
        };
      })
    );
    setPhysicsState((prev) => ({
      ...prev,
      isingCoupling: 0.38,
      autocorrelation: 0.24,
      susceptibility: 1.18,
      reflexiveIndex: 0.09,
      obsSkewTail: 0.08,
    }));
    appendLog(
      'SUCCESS',
      'REINSTATE',
      `Global rollback executed to last hash-verified equilibrium. All channels re-keyed via QKD.`
    );
  };

  // Layer 4 Customer Registry CRUD & Alert Dispatch Handlers
  const openAddCustomerForm = () => {
    setEditingCustomerId(null);
    setCustomerFormError('');
    setCustomerForm({
      user_name: '',
      email: '',
      phone: '',
      tier: 'Institutional Prime',
      sourceId: 'SRC-ALPHA',
      exposureM: '10.0',
      alertThreshold: '0.90',
    });
    setShowAddCustomer(true);
  };

  const openEditCustomerForm = (cust) => {
    setEditingCustomerId(cust.id);
    setCustomerFormError('');
    setCustomerForm({
      user_name: cust.user_name,
      email: cust.email,
      phone: cust.phone,
      tier: cust.tier,
      sourceId: cust.sourceId,
      exposureM: String(cust.exposureM),
      alertThreshold: String(cust.alertThreshold),
    });
    setShowAddCustomer(true);
  };

  const handleSaveCustomer = (e) => {
    e.preventDefault();
    const cleanUser = customerForm.user_name.trim();
    const cleanEmail = customerForm.email.trim();
    const cleanPhone = customerForm.phone.trim();

    if (!cleanUser || !cleanEmail || !cleanPhone) {
      setCustomerFormError('user_name, email, and phone number are all required.');
      return;
    }
    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setCustomerFormError('Please provide a valid email address.');
      return;
    }

    const formattedUser = cleanUser.startsWith('@') ? cleanUser : `@${cleanUser}`;
    const parsedExposure = Math.max(0.5, parseFloat(customerForm.exposureM) || 5.0);
    const parsedThreshold = Math.max(0.1, parseFloat(customerForm.alertThreshold) || 0.9);

    if (editingCustomerId) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === editingCustomerId
            ? {
                ...c,
                user_name: formattedUser,
                email: cleanEmail,
                phone: cleanPhone,
                tier: customerForm.tier,
                sourceId: customerForm.sourceId,
                exposureM: parsedExposure,
                alertThreshold: parsedThreshold,
              }
            : c
        )
      );
      appendLog(
        'INFO',
        'LAYER-4',
        `Updated customer profile ${formattedUser} (${cleanEmail} | ${cleanPhone}) on ${customerForm.sourceId}.`
      );
    } else {
      const newId = `CUST-${String(customers.length + 1).padStart(2, '0')}`;
      setCustomers((prev) => [
        {
          id: newId,
          user_name: formattedUser,
          email: cleanEmail,
          phone: cleanPhone,
          tier: customerForm.tier,
          sourceId: customerForm.sourceId,
          exposureM: parsedExposure,
          alertThreshold: parsedThreshold,
          alertsSent: 0,
          lastAlertStatus: 'NOMINAL',
        },
        ...prev,
      ]);
      appendLog(
        'SUCCESS',
        'LAYER-4',
        `Registered subscriber ${formattedUser} (${cleanEmail} | ${cleanPhone}) subscribed to ${customerForm.sourceId}.`
      );
    }

    setShowAddCustomer(false);
    setEditingCustomerId(null);
    setCustomerFormError('');
  };

  const handleDeleteCustomer = (cust) => {
    setCustomers((prev) => prev.filter((c) => c.id !== cust.id));
    appendLog('WARNING', 'LAYER-4', `Removed subscriber ${cust.user_name} (${cust.email}) from registry.`);
  };

  const handleDispatchCustomerAlert = (cust, currentIllusion, personalCost) => {
    setCustomers((prev) =>
      prev.map((c) =>
        c.id === cust.id
          ? {
              ...c,
              alertsSent: c.alertsSent + 1,
              lastAlertStatus: 'ALERT SENT',
            }
          : c
      )
    );
    appendLog(
      'WARNING',
      'ALERT-SMS/MAIL',
      `Dispatched Illusion Advisory to ${cust.user_name} [${cust.email} | ${cust.phone}] — ${cust.sourceId} I_s=${currentIllusion.toFixed(
        3
      )}, Est. Illusion Risk=$${personalCost.toFixed(2)}M.`
    );
  };

  // Core simulation step function
  const stepSimulation = useCallback(() => {
    setTick((prevTick) => {
      const nextTick = prevTick + 1;
      setActiveStep((nextTick % 7) + 1);

      // Noise helper
      const jitter = (scale) => (Math.random() - 0.5) * 2 * scale;

      // Update Physics State based on active scenario
      setPhysicsState((prev) => {
        let targetMu = 0.03 * Math.sin(nextTick * 0.12);
        let targetSigma = 0.72;
        let targetSkewTail = 0.08;
        let targetCoupling = 0.38;
        let targetMag = 0.15 * Math.cos(nextTick * 0.08);
        let targetSusc = 1.18;
        let targetAuto = 0.24;
        let targetReflexive = 0.1;
        let targetNumErr = 0.0032;

        if (scenario === 'PHASE_TRANSITION') {
          targetCoupling = 0.94 + jitter(0.03);
          targetMag = -0.68 + jitter(0.08);
          targetSusc = 4.85 + jitter(0.35);
          targetAuto = 0.89 + jitter(0.03);
          targetSigma = 1.18 + jitter(0.06);
          targetSkewTail = 0.34;
          targetNumErr = 0.0084;
        } else if (scenario === 'MODEL_AMBIGUITY') {
          targetCoupling = 0.67 + jitter(0.04);
          targetMag = 0.02 + jitter(0.18);
          targetSusc = 2.65 + jitter(0.2);
          targetAuto = 0.58 + jitter(0.04);
          targetSigma = 1.05 + jitter(0.05);
          targetSkewTail = 0.28;
          targetNumErr = 0.0061;
        } else if (scenario === 'REFLEXIVE_LOOP') {
          targetMu = 0.52 * Math.sin(nextTick * 0.25);
          targetSigma = 0.54 + jitter(0.04);
          targetReflexive = 0.84 + jitter(0.05);
          targetAuto = 0.74 + jitter(0.04);
          targetCoupling = 0.61;
        } else if (scenario === 'EAVESDROPPER') {
          targetCoupling = 0.44 + jitter(0.03);
          targetAuto = 0.33 + jitter(0.03);
          targetReflexive = 0.16;
        }

        // Smooth exponential relaxation toward target regime state
        const alpha = 0.32;
        return {
          obsMu: prev.obsMu + alpha * (targetMu - prev.obsMu) + jitter(0.02),
          obsSigma: Math.max(0.35, prev.obsSigma + alpha * (targetSigma - prev.obsSigma) + jitter(0.015)),
          obsSkewTail: Math.max(0.02, prev.obsSkewTail + alpha * (targetSkewTail - prev.obsSkewTail)),
          isingCoupling: Math.max(0.1, Math.min(1.15, prev.isingCoupling + alpha * (targetCoupling - prev.isingCoupling))),
          magnetization: Math.max(-1, Math.min(1, prev.magnetization + alpha * (targetMag - prev.magnetization))),
          susceptibility: Math.max(0.5, prev.susceptibility + alpha * (targetSusc - prev.susceptibility)),
          autocorrelation: Math.max(0.05, Math.min(0.99, prev.autocorrelation + alpha * (targetAuto - prev.autocorrelation))),
          numericalErrorBudget: Math.max(0.001, prev.numericalErrorBudget + alpha * (targetNumErr - prev.numericalErrorBudget)),
          reflexiveIndex: Math.max(0.02, Math.min(1, prev.reflexiveIndex + alpha * (targetReflexive - prev.reflexiveIndex))),
        };
      });

      // Update Layer 0 Sources (QBER, Fidelity, Hash Chain, Auto-Quarantine check)
      setSources((prevSources) =>
        prevSources.map((src, idx) => {
          let targetQber = 1.7 + idx * 0.45 + jitter(0.25);
          let targetFid = 0.985 - idx * 0.009 + jitter(0.004);
          let targetDecoh = 0.012 + idx * 0.005;

          if (scenario === 'EAVESDROPPER' && src.id === 'SRC-GAMMA') {
            targetQber = 14.8 + jitter(1.4); // Breaches 11% BB84 threshold
            targetFid = 0.81 + jitter(0.03); // Breaches 0.90 fidelity threshold
            targetDecoh = 0.145;
          } else if (scenario === 'MODEL_AMBIGUITY') {
            targetQber += 1.6;
            targetFid -= 0.025;
            targetDecoh = 0.058;
          } else if (scenario === 'REFLEXIVE_LOOP' && src.id === 'SRC-ALPHA') {
            targetDecoh = 0.082;
          }

          const nextQber = Math.max(0.4, Number((src.qber + 0.35 * (targetQber - src.qber)).toFixed(2)));
          const nextFid = Math.max(
            0.5,
            Math.min(0.999, Number((src.fidelity + 0.35 * (targetFid - src.fidelity)).toFixed(3)))
          );
          const nextDecoh = Math.max(
            0.005,
            Number((src.decoherenceRate + 0.3 * (targetDecoh - src.decoherenceRate)).toFixed(3))
          );

          // Check BB84 QBER breach (>11%) or Teleportation Fidelity drop (<0.90)
          const breached = nextQber > 11.0 || nextFid < 0.9;
          let nextQuarantined = src.quarantined;
          let nextHash = src.verifiedHash;
          let nextGoodTick = src.lastGoodTick;

          if (breached && !src.quarantined) {
            nextQuarantined = true;
            if ((lastAlertTickRef.current[src.id] || 0) + 8 < nextTick) {
              lastAlertTickRef.current[src.id] = nextTick;
              appendLog(
                'CRITICAL',
                src.id,
                `QKD Breach! QBER=${nextQber.toFixed(1)}% (>11%) | Fidelity=${nextFid.toFixed(3)} (<0.90). Auto-quarantined & rolled back to ${src.verifiedHash}.`
              );
            }
          } else if (!breached && !nextQuarantined) {
            // Advance no-cloning hash chain cleanly
            nextHash = generateStateHash(nextTick, nextQber + nextFid);
            nextGoodTick = nextTick;
          }

          return {
            ...src,
            qber: nextQber,
            fidelity: nextFid,
            decoherenceRate: nextDecoh,
            quarantined: nextQuarantined,
            verifiedHash: nextHash,
            lastGoodTick: nextGoodTick,
          };
        })
      );

      return nextTick;
    });
  }, [scenario, appendLog]);

  // Real-time simulation timer
  useEffect(() => {
    if (!isRunning) return;
    const intervalMs = Math.round(950 / simSpeed);
    const timer = setInterval(stepSimulation, intervalMs);
    return () => clearInterval(timer);
  }, [isRunning, simSpeed, stepSimulation]);

  // ============================================================================
  // DERIVED LAYER 1, 2, 3, 4 CALCULATIONS (MEMOIZED)
  // ============================================================================
  const telemetry = useMemo(() => {
    const {
      obsMu,
      obsSigma,
      obsSkewTail,
      isingCoupling,
      magnetization,
      susceptibility,
      autocorrelation,
      numericalErrorBudget,
      reflexiveIndex,
    } = physicsState;

    // 1. Construct Observed Empirical Distribution P_observed(x)
    const observedPdf = X_GRID.map((x) => {
      if (scenario === 'PHASE_TRANSITION') {
        return (
          0.35 * gaussianPdf(x, obsMu, obsSigma * 0.85) +
          0.65 * isingPdf(x, isingCoupling, magnetization, obsSigma)
        );
      }
      if (scenario === 'MODEL_AMBIGUITY') {
        return (
          0.34 * gaussianPdf(x, -0.85, 0.55) +
          0.33 * gaussianPdf(x, 0.95, 0.58) +
          0.33 * pathIntegralJumpPdf(x, 0, 0.9, 0.35)
        );
      }
      if (scenario === 'REFLEXIVE_LOOP') {
        return (
          0.7 * gaussianPdf(x, obsMu + reflexiveIndex * 0.65, obsSigma * 0.72) +
          0.3 * gaussianPdf(x, -obsMu * 0.8, obsSigma * 1.15)
        );
      }
      return (
        (1 - obsSkewTail) * gaussianPdf(x, obsMu, obsSigma) +
        obsSkewTail * pathIntegralJumpPdf(x, obsMu - 0.2, obsSigma * 1.2, 0.25)
      );
    });

    // Normalize discrete densities so sum(p * dx) = 1
    const normalize = (arr) => {
      const sum = arr.reduce((acc, v) => acc + v * DX, 0) || 1;
      return arr.map((v) => v / sum);
    };

    const pObs = normalize(observedPdf);

    // 2. Construct Competing Layer 1 Physics Models P_m(x)
    const pLangevin = normalize(X_GRID.map((x) => gaussianPdf(x, obsMu * 0.6, 0.74)));
    const pIsing = normalize(
      X_GRID.map((x) => isingPdf(x, isingCoupling, magnetization, 0.68))
    );
    const pPathIntegral = normalize(
      X_GRID.map((x) => pathIntegralJumpPdf(x, obsMu * 0.8, 0.82, 0.28))
    );

    // 3. Model Losses L_m = D_KL(P_m || P_obs)
    const lossLangevin = computeKLDivergence(pLangevin, pObs, DX);
    const lossIsing = computeKLDivergence(pIsing, pObs, DX);
    const lossPathIntegral = computeKLDivergence(pPathIntegral, pObs, DX);

    // 4. Layer 2: Gibbs Statistical Physics Ensemble
    const losses = [lossLangevin, lossIsing, lossPathIntegral];
    const minLoss = Math.min(...losses);
    // Shift by minLoss for numerical stability before computing partition function Z
    const unnormWeights = losses.map((L) => Math.exp(-beta * (L - minLoss)));
    const Z_shifted = unnormWeights.reduce((a, b) => a + b, 0);
    const weights = unnormWeights.map((w) => w / Z_shifted);

    // True partition function Z and Free Energy F = -(1/β) * ln(Z)
    const logZ = -beta * minLoss + Math.log(Z_shifted);
    const Z = Math.exp(logZ);
    const freeEnergy = -(1 / Math.max(0.05, beta)) * logZ;

    // Shannon Entropy S = -Σ w_m ln(w_m) (Normalized by ln(3) for 0..1 scale as well)
    const entropyRaw = -weights.reduce((acc, w) => acc + (w > 1e-9 ? w * Math.log(w) : 0), 0);
    const maxEntropy = Math.log(3);
    const entropyNorm = entropyRaw / maxEntropy;

    // Gibbs Ensemble Posterior Distribution P_ens(x) = Σ w_m P_m(x)
    const pEnsemble = X_GRID.map(
      (_, i) =>
        weights[0] * pLangevin[i] +
        weights[1] * pIsing[i] +
        weights[2] * pPathIntegral[i]
    );

    const ensembleKL = computeKLDivergence(pEnsemble, pObs, DX);

    // 5. Layer 3: Illusion Index I_s per source
    // I_s = D_KL(P_model || P_observed) + λ1 * QBER_s + λ2 * (1 - F_teleport) + λ3 * S_model
    const sourceMetrics = sources.map((src, idx) => {
      // Source-specific local KL perturbation (e.g., feed latency/jitter)
      const sourceSpecificKL = ensembleKL * (1 + idx * 0.12 + (src.quarantined ? 0.85 : 0));
      const qberFraction = src.qber / 100;
      const qberTerm = lambda1 * qberFraction;
      const fidelityTerm = lambda2 * (1 - src.fidelity);
      const entropyTerm = lambda3 * entropyNorm;
      const illusionIndex = sourceSpecificKL + qberTerm + fidelityTerm + entropyTerm;

      // Decoherence-adjusted effective trust weight
      const effectiveWeight = src.quarantined
        ? 0
        : Math.max(0.02, Math.exp(-src.decoherenceRate * 6) / (1 + illusionIndex));

      // Layer 4: Financial Impact Engine per source
      // VoI_s scales inversely with illusion noise & decoherence
      const voi = src.quarantined
        ? 0
        : src.baseVoI * Math.exp(-0.45 * illusionIndex) * (1 - src.decoherenceRate);
      // Illusion Cost C_s ≈ I_s × exposure × loss sensitivity
      const illusionCost = src.quarantined
        ? 0
        : illusionIndex * exposureMillions * lossSensitivity;
      const netRoi = voi - illusionCost - src.acquisitionCost;

      return {
        ...src,
        klTerm: sourceSpecificKL,
        qberTerm,
        fidelityTerm,
        entropyTerm,
        illusionIndex,
        effectiveWeight,
        voi,
        illusionCost,
        netRoi,
      };
    });

    const activeSources = sourceMetrics.filter((s) => !s.quarantined);
    const systemIllusionIndex =
      activeSources.length > 0
        ? activeSources.reduce((acc, s) => acc + s.illusionIndex, 0) / activeSources.length
        : 2.5;

    const totalVoI = sourceMetrics.reduce((acc, s) => acc + s.voi, 0);
    const totalIllusionCost = sourceMetrics.reduce((acc, s) => acc + s.illusionCost, 0);
    const totalNetRoi = sourceMetrics.reduce((acc, s) => acc + s.netRoi, 0);

    // Parametric + Fat-tail Ensemble VaR / CVaR (95%) in $M
    const tailMultiplier = 1 + 0.45 * isingCoupling + 0.35 * entropyNorm + 0.25 * systemIllusionIndex;
    const dailyVol = 0.016 * obsSigma * tailMultiplier;
    const var95 = exposureMillions * dailyVol * 1.645;
    const cvar95 = exposureMillions * dailyVol * 2.063 * (1 + 0.15 * obsSkewTail);

    // Recommended Exposure Scaling (Illusion-adjusted Kelly/Risk budget)
    const recommendedAllocationPct = Math.max(
      15,
      Math.min(100, Math.round(100 * Math.exp(-0.42 * systemIllusionIndex) * (1 - 0.3 * reflexiveIndex)))
    );

    // Layer 4: Enrich customer profiles with live subscribed source metrics & personalized Illusion Cost
    const sourceMap = Object.fromEntries(sourceMetrics.map((s) => [s.id, s]));
    const enrichedCustomers = customers.map((cust) => {
      const subSource = sourceMap[cust.sourceId] || sourceMetrics[0];
      const srcIllusion = subSource ? subSource.illusionIndex : systemIllusionIndex;
      const personalIllusionCost = srcIllusion * cust.exposureM * lossSensitivity;
      const isBreached = Boolean(subSource?.quarantined) || srcIllusion >= cust.alertThreshold;

      return {
        ...cust,
        sourceName: subSource?.name || cust.sourceId,
        sourceQuarantined: Boolean(subSource?.quarantined),
        currentIllusion: srcIllusion,
        personalIllusionCost,
        isBreached,
      };
    });

    return {
      pObs,
      pLangevin,
      pIsing,
      pPathIntegral,
      pEnsemble,
      models: [
        {
          id: 'M1',
          name: 'Langevin SDE',
          desc: 'Mean-reverting Fokker-Planck diffusion',
          loss: lossLangevin,
          weight: weights[0],
          color: '#38bdf8',
        },
        {
          id: 'M2',
          name: 'Ising Herding Lattice',
          desc: 'Criticality & tail clustering',
          loss: lossIsing,
          weight: weights[1],
          color: '#f59e0b',
        },
        {
          id: 'M3',
          name: 'Path-Integral Jump',
          desc: 'Fat-tailed derivative pricing',
          loss: lossPathIntegral,
          weight: weights[2],
          color: '#a855f7',
        },
      ],
      Z,
      freeEnergy,
      entropyRaw,
      entropyNorm,
      ensembleKL,
      sourceMetrics,
      systemIllusionIndex,
      totalVoI,
      totalIllusionCost,
      totalNetRoi,
      var95,
      cvar95,
      recommendedAllocationPct,
      enrichedCustomers,
    };
  }, [
    physicsState,
    scenario,
    beta,
    sources,
    lambda1,
    lambda2,
    lambda3,
    exposureMillions,
    lossSensitivity,
    customers,
  ]);

  // Filtered Layer 4 customer rows
  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    return telemetry.enrichedCustomers.filter((c) => {
      const matchesSource = customerSourceFilter === 'ALL' || c.sourceId === customerSourceFilter;
      const matchesQuery =
        !q ||
        c.user_name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.tier.toLowerCase().includes(q);
      return matchesSource && matchesQuery;
    });
  }, [telemetry.enrichedCustomers, customerSearch, customerSourceFilter]);

  // Update sparkline history whenever tick advances
  useEffect(() => {
    setHistory((prev) => ({
      entropy: [...prev.entropy.slice(-23), telemetry.entropyNorm],
      freeEnergy: [...prev.freeEnergy.slice(-23), telemetry.freeEnergy],
      autocorr: [...prev.autocorr.slice(-23), physicsState.autocorrelation],
      illusionAvg: [...prev.illusionAvg.slice(-23), telemetry.systemIllusionIndex],
      cvar95: [...prev.cvar95.slice(-23), telemetry.cvar95],
    }));
  }, [tick]);

  // Determine overall system alert posture
  const systemStatus = useMemo(() => {
    const anyQuarantined = sources.some((s) => s.quarantined);
    if (anyQuarantined) {
      return {
        label: 'QUARANTINE ACTIVE // STATE ISOLATED',
        tone: 'crimson',
        badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
        dotClass: 'bg-rose-500 animate-ping',
      };
    }
    if (telemetry.systemIllusionIndex > 1.35 || physicsState.autocorrelation > 0.72) {
      return {
        label: 'ELEVATED ILLUSION GAP // HEDGE WIDENED',
        tone: 'amber',
        badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
        dotClass: 'bg-amber-400 animate-pulse',
      };
    }
    return {
      label: 'COHERENT EQUILIBRIUM // VERIFIED',
      tone: 'emerald',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
      dotClass: 'bg-emerald-400',
    };
  }, [sources, telemetry.systemIllusionIndex, physicsState.autocorrelation]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-emerald-500/30 selection:text-emerald-200 flex flex-col">
      {/* ===================================================================== */}
      {/* TOP INSTITUTIONAL QUANTITATIVE TELEMETRY HEADER                        */}
      {/* ===================================================================== */}
      <header className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/90 px-4 py-3">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Brand & System Status */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-500/20 via-sky-500/20 to-slate-900 border border-emerald-500/40 flex items-center justify-center shadow-lg shadow-emerald-950/40">
              <Atom className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-50">
                  IDCS <span className="text-slate-400 font-normal">//</span>{' '}
                  <span className="text-emerald-400">Illusion Dynamics Complex System</span>
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono border ${systemStatus.badgeClass}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${systemStatus.dotClass}`} />
                  {systemStatus.label}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                QKD-Provenance • Statistical Physics Ensemble • Epistemic Gap Valuation
              </p>
            </div>
          </div>

          {/* Simulation Controls & Architecture Blueprint Trigger */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-slate-900/90 border border-slate-800 rounded-lg p-1">
              <button
                onClick={() => setIsRunning(!isRunning)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-mono font-medium transition ${
                  isRunning
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                }`}
                title={isRunning ? 'Pause Real-Time Engine' : 'Resume Real-Time Engine'}
              >
                {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isRunning ? 'LIVE' : 'PAUSED'}
              </button>

              <button
                onClick={stepSimulation}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-mono text-slate-300 hover:bg-slate-800 transition"
                title="Advance Single Control Loop Step"
              >
                <SkipForward className="w-3.5 h-3.5" />
                STEP
              </button>

              <div className="h-4 w-px bg-slate-800 mx-1" />

              {[1, 2, 4].map((spd) => (
                <button
                  key={spd}
                  onClick={() => setSimSpeed(spd)}
                  className={`px-2 py-1 rounded text-xs font-mono transition ${
                    simSpeed === spd
                      ? 'bg-sky-500/20 text-sky-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-slate-900/80 border border-slate-800 rounded-lg font-mono text-xs">
              <span className="text-slate-500">TICK</span>
              <span className="text-slate-100 font-semibold">#{tick.toString().padStart(5, '0')}</span>
            </div>

            <button
              onClick={handleGlobalReinstate}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono text-emerald-300 transition"
              title="Rollback to last hash-verified state & re-key QKD channels"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reinstate Verified State</span>
            </button>

            <button
              onClick={() => setShowBlueprint(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-xs font-mono text-sky-300 transition"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Math & Specs</span>
            </button>
          </div>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* SCENARIO STRESS INJECTOR & 7-STEP CONTROL LOOP BAR                    */}
      {/* ===================================================================== */}
      <div className="bg-slate-900/50 border-b border-slate-800/80 px-4 py-2.5">
        <div className="max-w-[1600px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Scenario Injectors */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1 mr-1">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              Stress Injector:
            </span>
            {Object.values(SCENARIOS).map((sc) => {
              const active = scenario === sc.id;
              const activeStyles = {
                emerald: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-sm shadow-emerald-950',
                crimson: 'bg-rose-500/20 text-rose-300 border-rose-500/50 shadow-sm shadow-rose-950',
                amber: 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-sm shadow-amber-950',
                violet: 'bg-purple-500/20 text-purple-300 border-purple-500/50 shadow-sm shadow-purple-950',
                cyan: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-sm shadow-cyan-950',
              }[sc.color];

              return (
                <button
                  key={sc.id}
                  onClick={() => handleScenarioChange(sc.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-mono border transition ${
                    active
                      ? activeStyles
                      : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {sc.shortName}
                </button>
              );
            })}
          </div>

          {/* 7-Step Control Loop Pulse Pipeline */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
            {CONTROL_LOOP_STEPS.map((st, i) => {
              const isCurrent = activeStep === st.id;
              return (
                <React.Fragment key={st.id}>
                  <div
                    className={`flex items-center gap-1.5 px-2 py-1 rounded border text-[10px] font-mono whitespace-nowrap transition-all ${
                      isCurrent
                        ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 scale-[1.02]'
                        : 'bg-slate-950/60 border-slate-800/80 text-slate-500'
                    }`}
                    title={st.desc}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isCurrent ? 'bg-emerald-400' : 'bg-slate-700'
                      }`}
                    />
                    <span>
                      {st.id}.{st.label}
                    </span>
                  </div>
                  {i < CONTROL_LOOP_STEPS.length - 1 && (
                    <span className="text-slate-700 text-[10px]">→</span>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* MAIN DASHBOARD TELEMETRY GRID                                         */}
      {/* ===================================================================== */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-4 space-y-4">
        {/* Active Scenario Narrative Banner */}
        <div className="bg-slate-900/75 border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Info className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-xs font-mono text-slate-300">
              <strong className="text-slate-100">{SCENARIOS[scenario].name}:</strong>{' '}
              {SCENARIOS[scenario].description}
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono">
            <span className="text-slate-400">
              System Illusion Index <strong className="text-slate-100">I_sys</strong>:
            </span>
            <span
              className={`px-2 py-0.5 rounded font-bold ${
                telemetry.systemIllusionIndex > 1.35
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  : telemetry.systemIllusionIndex > 0.85
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              }`}
            >
              {telemetry.systemIllusionIndex.toFixed(3)} nats
            </span>
          </div>
        </div>

        {/* =================================================================== */}
        {/* LAYER 0: SOURCE & PROVENANCE (QUANTUM CRYPTOGRAPHY & TELEPORTATION) */}
        {/* =================================================================== */}
        <section className="bg-slate-900/60 border border-slate-800/90 rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 font-mono text-[11px] font-semibold">
                LAYER 0
              </span>
              <h2 className="text-sm font-semibold tracking-wide uppercase text-slate-200">
                Source & Provenance // QKD Channel Integrity & No-Cloning State Transfer
              </h2>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              BB84 Tamper Threshold: <span className="text-rose-400">QBER &gt; 11.0%</span> • Bell Fidelity Floor:{' '}
              <span className="text-amber-400">F &lt; 0.900</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {telemetry.sourceMetrics.map((src) => {
              const qberBreach = src.qber > 11.0;
              const fidBreach = src.fidelity < 0.9;
              const isAlert = src.quarantined || qberBreach || fidBreach;

              return (
                <div
                  key={src.id}
                  className={`rounded-xl p-3.5 border transition-all ${
                    isAlert
                      ? 'bg-rose-950/20 border-rose-500/50 shadow-lg shadow-rose-950/20'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-100">{src.id}</span>
                        {src.quarantined ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/25 border border-rose-500/50 text-rose-300 text-[10px] font-mono font-semibold">
                            <ShieldAlert className="w-3 h-3" /> QUARANTINED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono">
                            <ShieldCheck className="w-3 h-3" /> VERIFIED
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-300 font-medium mt-0.5">{src.name}</p>
                      <p className="text-[10px] font-mono text-slate-500">{src.protocol}</p>
                    </div>

                    <button
                      onClick={() => toggleQuarantineSource(src.id)}
                      className={`px-2.5 py-1 rounded text-[11px] font-mono border transition ${
                        src.quarantined
                          ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/40'
                          : 'bg-slate-900 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border-slate-700 hover:border-rose-500/40'
                      }`}
                    >
                      {src.quarantined ? 'Reinstate' : 'Quarantine'}
                    </button>
                  </div>

                  {/* QBER & Teleportation Fidelity Gauges */}
                  <div className="space-y-2.5 my-3">
                    {/* QBER Bar */}
                    <div>
                      <div className="flex justify-between text-[11px] font-mono mb-1">
                        <span className="text-slate-400">QBER (Channel Noise/Tamper)</span>
                        <span className={qberBreach ? 'text-rose-400 font-bold' : 'text-emerald-300'}>
                          {src.qber.toFixed(2)}%
                        </span>
                      </div>
                      <div className="relative h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                        <div
                          className={`h-full transition-all duration-300 ${
                            qberBreach ? 'bg-rose-500' : src.qber > 7 ? 'bg-amber-400' : 'bg-emerald-400'
                          }`}
                          style={{ width: `${Math.min(100, (src.qber / 20) * 100)}%` }}
                        />
                        {/* 11% BB84 Threshold Marker (11/20 = 55%) */}
                        <div
                          className="absolute top-0 bottom-0 w-0.5 bg-rose-400 z-10"
                          style={{ left: '55%' }}
                          title="11% BB84 Threshold"
                        />
                      </div>
                    </div>

                    {/* Teleportation Fidelity Bar */}
                    <div>
                      <div className="flex justify-between text-[11px] font-mono mb-1">
                        <span className="text-slate-400">Bell Teleportation Fidelity (F)</span>
                        <span className={fidBreach ? 'text-rose-400 font-bold' : 'text-sky-300'}>
                          {src.fidelity.toFixed(3)}
                        </span>
                      </div>
                      <div className="relative h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                        <div
                          className={`h-full transition-all duration-300 ${
                            fidBreach ? 'bg-rose-500' : 'bg-sky-400'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, ((src.fidelity - 0.5) / 0.5) * 100))}%` }}
                        />
                        {/* 0.90 Threshold Marker ((0.9-0.5)/0.5 = 80%) */}
                        <div
                          className="absolute top-0 bottom-0 w-0.5 bg-amber-400 z-10"
                          style={{ left: '80%' }}
                          title="0.90 Fidelity Floor"
                        />
                      </div>
                    </div>
                  </div>

                  {/* No-Cloning State Lock & Decoherence Footer */}
                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span className="flex items-center gap-1 text-slate-300" title="No-Cloning Single-Owner State Hash">
                      <Lock className="w-3 h-3 text-emerald-400" />
                      {src.verifiedHash}
                    </span>
                    <span>
                      γ_decoh: <strong className="text-slate-200">{src.decoherenceRate.toFixed(3)}</strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* =================================================================== */}
        {/* MIDDLE GRID: LAYER 1 (COMPUTATIONAL PHYSICS) & LAYER 2 (STAT PHYS)  */}
        {/* =================================================================== */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* LAYER 1: COMPUTATIONAL PHYSICS ENGINE (7 cols) */}
          <section className="xl:col-span-7 bg-slate-900/60 border border-slate-800/90 rounded-xl p-4 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-[11px] font-semibold">
                    LAYER 1
                  </span>
                  <h2 className="text-sm font-semibold tracking-wide uppercase text-slate-200">
                    Computational Physics Engine // Predictive Densities P_m(x) vs P_obs(x)
                  </h2>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-mono">
                  <span className="text-slate-400">Num. Error Budget:</span>
                  <span
                    className={`px-1.5 py-0.5 rounded ${
                      physicsState.numericalErrorBudget > 0.007
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-slate-800 text-emerald-300'
                    }`}
                  >
                    ε = {physicsState.numericalErrorBudget.toFixed(4)}
                  </span>
                </div>
              </div>

              {/* Distribution SVG Plot */}
              <div className="bg-slate-950/80 border border-slate-800/90 rounded-lg p-3">
                <DistributionChart
                  observedPdf={telemetry.pObs}
                  langevinPdf={telemetry.pLangevin}
                  isingPdfArr={telemetry.pIsing}
                  pathIntegralPdf={telemetry.pPathIntegral}
                  ensemblePdf={telemetry.pEnsemble}
                />
              </div>
            </div>

            {/* Competing Model Loss & Gibbs Posterior Weights Table */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-3">
              {telemetry.models.map((m) => (
                <div
                  key={m.id}
                  className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold" style={{ color: m.color }}>
                      {m.id}: {m.name}
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-100">
                      w = {(m.weight * 100).toFixed(1)}%
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">{m.desc}</p>
                  <div className="mt-2">
                    <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{ width: `${m.weight * 100}%`, backgroundColor: m.color }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] font-mono text-slate-400 mt-1">
                      <span>Loss L_m (D_KL):</span>
                      <span className="text-slate-200">{m.loss.toFixed(4)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* LAYER 2: STATISTICAL PHYSICS INTERPRETATION MONITOR (5 cols) */}
          <section className="xl:col-span-5 bg-slate-900/60 border border-slate-800/90 rounded-xl p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-[11px] font-semibold">
                    LAYER 2
                  </span>
                  <h2 className="text-sm font-semibold tracking-wide uppercase text-slate-200">
                    Statistical Physics // Gibbs Ensemble & Criticality
                  </h2>
                </div>
              </div>

              {/* Interactive Evidence Temperature Beta Slider */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 mb-3">
                <div className="flex items-center justify-between text-xs font-mono mb-1.5">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                    Evidence Inverse Temperature (β)
                  </span>
                  <span className="text-amber-300 font-bold">β = {beta.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="8.0"
                  step="0.1"
                  value={beta}
                  onChange={(e) => setBeta(parseFloat(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
                  <span>0.2 (High Temp / Flat Weights)</span>
                  <span>w_m ∝ exp(−β·L_m)</span>
                  <span>8.0 (Winner-Take-All)</span>
                </div>
              </div>

              {/* Thermodynamic & Critical Slowing Down Metrics Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                {/* Model Weight Entropy S */}
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5">
                  <div className="flex justify-between items-baseline">
                    <span className="text-[11px] font-mono text-slate-400">Entropy S / S_max</span>
                    <span
                      className={`text-sm font-mono font-bold ${
                        telemetry.entropyNorm > 0.82 ? 'text-purple-400' : 'text-slate-100'
                      }`}
                    >
                      {telemetry.entropyNorm.toFixed(3)}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 mb-1">Interpretive ambiguity</p>
                  <Sparkline data={history.entropy} color="#c084fc" threshold={0.82} minVal={0} maxVal={1} />
                </div>

                {/* Lag-1 Autocorrelation (Critical Slowing Down) */}
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5">
                  <div className="flex justify-between items-baseline">
                    <span className="text-[11px] font-mono text-slate-400">Autocorr ρ(1)</span>
                    <span
                      className={`text-sm font-mono font-bold ${
                        physicsState.autocorrelation > 0.7 ? 'text-amber-400' : 'text-emerald-300'
                      }`}
                    >
                      {physicsState.autocorrelation.toFixed(3)}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 mb-1">Critical slowing detector</p>
                  <Sparkline data={history.autocorr} color="#f59e0b" threshold={0.7} minVal={0} maxVal={1} />
                </div>

                {/* Free Energy F */}
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5">
                  <div className="flex justify-between items-baseline">
                    <span className="text-[11px] font-mono text-slate-400">Free Energy F</span>
                    <span className="text-sm font-mono font-bold text-sky-300">
                      {telemetry.freeEnergy.toFixed(3)}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 mb-1">F = −(1/β)·ln Z</p>
                  <Sparkline data={history.freeEnergy} color="#38bdf8" />
                </div>

                {/* Susceptibility & Magnetization */}
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-baseline">
                      <span className="text-[11px] font-mono text-slate-400">Susceptibility χ</span>
                      <span
                        className={`text-sm font-mono font-bold ${
                          physicsState.susceptibility > 3.2 ? 'text-rose-400' : 'text-slate-100'
                        }`}
                      >
                        {physicsState.susceptibility.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between items-baseline mt-1.5">
                      <span className="text-[11px] font-mono text-slate-400">Magnetization M</span>
                      <span className="text-xs font-mono text-slate-200">
                        {physicsState.magnetization >= 0 ? '+' : ''}
                        {physicsState.magnetization.toFixed(3)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 pt-1.5 border-t border-slate-800/80 flex justify-between text-[10px] font-mono text-slate-400">
                    <span>Partition Z:</span>
                    <span className="text-slate-200">{telemetry.Z.toFixed(3)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Regime Phase Warning Footer */}
            <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs font-mono">
              <span className="text-slate-400">Ising Coupling J / J_c:</span>
              <span
                className={`font-semibold ${
                  physicsState.isingCoupling > 0.8 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {physicsState.isingCoupling.toFixed(2)} / 1.00{' '}
                {physicsState.isingCoupling > 0.8 ? '[CRITICAL PHASE]' : '[SUB-CRITICAL]'}
              </span>
            </div>
          </section>
        </div>

        {/* =================================================================== */}
        {/* BOTTOM GRID: LAYER 3 (ILLUSION GAP) & LAYER 4 (FINANCIAL IMPACT)    */}
        {/* =================================================================== */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* LAYER 3: ILLUSION DYNAMICS (THE GAP ENGINE) (6 cols) */}
          <section className="xl:col-span-6 bg-slate-900/60 border border-slate-800/90 rounded-xl p-4 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-purple-500/15 border border-purple-500/30 text-purple-300 font-mono text-[11px] font-semibold">
                    LAYER 3
                  </span>
                  <h2 className="text-sm font-semibold tracking-wide uppercase text-slate-200">
                    Illusion Dynamics // Epistemic Gap Engine I_s
                  </h2>
                </div>

                {/* Reflexive Back-Action Badge */}
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-mono border ${
                    physicsState.reflexiveIndex > 0.55
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 animate-pulse'
                      : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  <Radio className="w-3 h-3" />
                  Back-Action: {(physicsState.reflexiveIndex * 100).toFixed(0)}%{' '}
                  {physicsState.reflexiveIndex > 0.55 ? '[REFLEXIVE FLAG]' : '[LOW]'}
                </span>
              </div>

              {/* Formula Display */}
              <div className="bg-slate-950/90 border border-slate-800 rounded-lg px-3 py-2 mb-3 font-mono text-xs text-slate-300 overflow-x-auto">
                I_s = <span className="text-emerald-300">D_KL(P_ens ‖ P_obs)</span> +{' '}
                <span className="text-rose-300">λ₁·QBER_s</span> +{' '}
                <span className="text-sky-300">λ₂·(1 − F_tel)</span> +{' '}
                <span className="text-purple-300">λ₃·S_model</span>
              </div>

              {/* Lambda Hyperparameter Sliders */}
              <div className="grid grid-cols-3 gap-2.5 mb-3">
                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2">
                  <div className="flex justify-between text-[11px] font-mono mb-1">
                    <span className="text-rose-300">λ₁ (QBER)</span>
                    <span className="text-slate-200">{lambda1.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="20"
                    step="0.5"
                    value={lambda1}
                    onChange={(e) => setLambda1(parseFloat(e.target.value))}
                    className="w-full accent-rose-400 h-1 bg-slate-800 rounded cursor-pointer"
                  />
                </div>

                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2">
                  <div className="flex justify-between text-[11px] font-mono mb-1">
                    <span className="text-sky-300">λ₂ (1−F)</span>
                    <span className="text-slate-200">{lambda2.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="12"
                    step="0.5"
                    value={lambda2}
                    onChange={(e) => setLambda2(parseFloat(e.target.value))}
                    className="w-full accent-sky-400 h-1 bg-slate-800 rounded cursor-pointer"
                  />
                </div>

                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2">
                  <div className="flex justify-between text-[11px] font-mono mb-1">
                    <span className="text-purple-300">λ₃ (Entropy)</span>
                    <span className="text-slate-200">{lambda3.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="2.5"
                    step="0.05"
                    value={lambda3}
                    onChange={(e) => setLambda3(parseFloat(e.target.value))}
                    className="w-full accent-purple-400 h-1 bg-slate-800 rounded cursor-pointer"
                  />
                </div>
              </div>

              {/* Stacked Component Decomposition Bars per Source */}
              <div className="space-y-2.5">
                {telemetry.sourceMetrics.map((src) => {
                  const total = Math.max(0.01, src.illusionIndex);
                  const scaleMax = 2.6; // Visual bar normalization ceiling
                  const pctKL = Math.min(100, (src.klTerm / scaleMax) * 100);
                  const pctQber = Math.min(100 - pctKL, (src.qberTerm / scaleMax) * 100);
                  const pctFid = Math.min(100 - pctKL - pctQber, (src.fidelityTerm / scaleMax) * 100);
                  const pctEnt = Math.min(
                    100 - pctKL - pctQber - pctFid,
                    (src.entropyTerm / scaleMax) * 100
                  );

                  return (
                    <div key={src.id} className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5">
                      <div className="flex items-center justify-between text-xs font-mono mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-200">{src.id}</span>
                          <span className="text-[10px] text-slate-500">
                            Trust Wt: {(src.effectiveWeight * 100).toFixed(0)}%
                          </span>
                        </div>
                        <span
                          className={`font-bold ${
                            src.illusionIndex > 1.35
                              ? 'text-rose-400'
                              : src.illusionIndex > 0.85
                              ? 'text-amber-300'
                              : 'text-emerald-300'
                          }`}
                        >
                          I_s = {src.illusionIndex.toFixed(3)}
                        </span>
                      </div>

                      {/* Stacked Bar */}
                      <div className="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden flex">
                        <div
                          style={{ width: `${pctKL}%` }}
                          className="bg-emerald-400 transition-all duration-300"
                          title={`D_KL: ${src.klTerm.toFixed(3)}`}
                        />
                        <div
                          style={{ width: `${pctQber}%` }}
                          className="bg-rose-500 transition-all duration-300"
                          title={`λ₁·QBER: ${src.qberTerm.toFixed(3)}`}
                        />
                        <div
                          style={{ width: `${pctFid}%` }}
                          className="bg-sky-400 transition-all duration-300"
                          title={`λ₂·(1-F): ${src.fidelityTerm.toFixed(3)}`}
                        />
                        <div
                          style={{ width: `${pctEnt}%` }}
                          className="bg-purple-400 transition-all duration-300"
                          title={`λ₃·S: ${src.entropyTerm.toFixed(3)}`}
                        />
                      </div>

                      <div className="flex flex-wrap justify-between text-[10px] font-mono text-slate-400 mt-1.5 gap-2">
                        <span className="text-emerald-300">KL:{src.klTerm.toFixed(2)}</span>
                        <span className="text-rose-300">QBER:{src.qberTerm.toFixed(2)}</span>
                        <span className="text-sky-300">Infid:{src.fidelityTerm.toFixed(2)}</span>
                        <span className="text-purple-300">Amb:{src.entropyTerm.toFixed(2)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* LAYER 4: FINANCIAL IMPACT ENGINE (6 cols) */}
          <section className="xl:col-span-6 bg-slate-900/60 border border-slate-800/90 rounded-xl p-4 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-[11px] font-semibold">
                    LAYER 5
                  </span>
                  <h2 className="text-sm font-semibold tracking-wide uppercase text-slate-200">
                    Financial Impact Engine // VoI, Illusion Cost & Risk Budget
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded">
                  Target Sizing: {telemetry.recommendedAllocationPct}% Notional
                </span>
              </div>

              {/* Exposure & Sensitivity Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3">
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5">
                  <div className="flex justify-between text-xs font-mono mb-1">
                    <span className="text-slate-400">Book Exposure ($M)</span>
                    <span className="text-slate-100 font-bold">${exposureMillions}M</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="250"
                    step="5"
                    value={exposureMillions}
                    onChange={(e) => setExposureMillions(parseFloat(e.target.value))}
                    className="w-full accent-emerald-400 h-1.5 bg-slate-800 rounded cursor-pointer"
                  />
                </div>

                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5">
                  <div className="flex justify-between text-xs font-mono mb-1">
                    <span className="text-slate-400">Loss Sensitivity (κ)</span>
                    <span className="text-slate-100 font-bold">{lossSensitivity.toFixed(3)}</span>
                  </div>
                  <input
                    type="range"
                    min="0.01"
                    max="0.12"
                    step="0.002"
                    value={lossSensitivity}
                    onChange={(e) => setLossSensitivity(parseFloat(e.target.value))}
                    className="w-full accent-amber-400 h-1.5 bg-slate-800 rounded cursor-pointer"
                  />
                </div>
              </div>

              {/* Portfolio Summary KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-[10px] font-mono text-slate-400 block">Gross VoI</span>
                  <span className="text-sm font-mono font-bold text-emerald-400">
                    +${telemetry.totalVoI.toFixed(2)}M
                  </span>
                </div>
                <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-[10px] font-mono text-slate-400 block">Illusion Cost C_s</span>
                  <span className="text-sm font-mono font-bold text-rose-400">
                    -${telemetry.totalIllusionCost.toFixed(2)}M
                  </span>
                </div>
                <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-[10px] font-mono text-slate-400 block">Net Source ROI</span>
                  <span
                    className={`text-sm font-mono font-bold ${
                      telemetry.totalNetRoi >= 0 ? 'text-sky-300' : 'text-rose-400'
                    }`}
                  >
                    {telemetry.totalNetRoi >= 0 ? '+' : ''}${telemetry.totalNetRoi.toFixed(2)}M
                  </span>
                </div>
                <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-[10px] font-mono text-slate-400 block">95% VaR / CVaR</span>
                  <span className="text-xs font-mono font-bold text-amber-300">
                    ${telemetry.var95.toFixed(2)}M / ${telemetry.cvar95.toFixed(2)}M
                  </span>
                </div>
              </div>

              {/* Per-Source Economic Attribution Table */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse font-mono text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] text-slate-400 uppercase bg-slate-900/60">
                      <th className="py-2 px-2.5">Source</th>
                      <th className="py-2 px-2 text-right">VoI_s</th>
                      <th className="py-2 px-2 text-right">Cost C_s</th>
                      <th className="py-2 px-2 text-right">Sec/Acq</th>
                      <th className="py-2 px-2.5 text-right">Net ROI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {telemetry.sourceMetrics.map((src) => (
                      <tr key={src.id} className={src.quarantined ? 'opacity-50' : ''}>
                        <td className="py-2 px-2.5 font-semibold text-slate-200">{src.id}</td>
                        <td className="py-2 px-2 text-right text-emerald-300">
                          +${src.voi.toFixed(2)}M
                        </td>
                        <td className="py-2 px-2 text-right text-rose-300">
                          -${src.illusionCost.toFixed(2)}M
                        </td>
                        <td className="py-2 px-2 text-right text-slate-400">
                          -${src.acquisitionCost.toFixed(2)}M
                        </td>
                        <td
                          className={`py-2 px-2.5 text-right font-bold ${
                            src.netRoi >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {src.netRoi >= 0 ? '+' : ''}${src.netRoi.toFixed(2)}M
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* CVaR Sparkline Footer */}
            <div className="mt-3 pt-2 border-t border-slate-800 flex items-center justify-between gap-4">
              <div className="text-[11px] font-mono text-slate-400 shrink-0">
                Ensemble 95% CVaR Trajectory:
              </div>
              <div className="w-48">
                <Sparkline data={history.cvar95} color="#f59e0b" height={24} />
              </div>
            </div>
          </section>
        </div>

        {/* =================================================================== */}
        {/* LAYER 4: CUSTOMER & STAKEHOLDER REGISTRY (USER_NAME, EMAIL, PHONE)  */}
        {/* =================================================================== */}
        <section className="bg-slate-900/60 border border-slate-800/90 rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-mono text-[11px] font-semibold">
                LAYER 4
              </span>
              <h2 className="text-sm font-semibold tracking-wide uppercase text-slate-200 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-cyan-400" />
                Customer & Stakeholder Registry // Subscriber Identity & Epistemic Risk Attribution
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Search Filter */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Filter user_name, email, phone..."
                  className="pl-8 pr-3 py-1.5 bg-slate-950/90 border border-slate-800 rounded-lg text-xs font-mono text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50 w-56"
                />
              </div>

              {/* Source Filter */}
              <select
                value={customerSourceFilter}
                onChange={(e) => setCustomerSourceFilter(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-950/90 border border-slate-800 rounded-lg text-xs font-mono text-slate-300 focus:outline-none focus:border-cyan-500/50"
              >
                <option value="ALL">All Feeds (3)</option>
                <option value="SRC-ALPHA">SRC-ALPHA</option>
                <option value="SRC-BETA">SRC-BETA</option>
                <option value="SRC-GAMMA">SRC-GAMMA</option>
              </select>

              {/* Add Customer Trigger */}
              <button
                onClick={openAddCustomerForm}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-xs font-mono text-cyan-200 font-medium transition"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Customer</span>
              </button>
            </div>
          </div>

          {/* Summary Bar for Registered Customers */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-3">
            <div className="bg-slate-950/75 border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between">
              <span className="text-[11px] font-mono text-slate-400">Active Subscribers</span>
              <span className="text-sm font-mono font-bold text-slate-100">
                {telemetry.enrichedCustomers.length}
              </span>
            </div>
            <div className="bg-slate-950/75 border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between">
              <span className="text-[11px] font-mono text-slate-400">Client Capital Covered</span>
              <span className="text-sm font-mono font-bold text-cyan-300">
                $
                {telemetry.enrichedCustomers
                  .reduce((acc, c) => acc + c.exposureM, 0)
                  .toFixed(1)}
                M
              </span>
            </div>
            <div className="bg-slate-950/75 border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between">
              <span className="text-[11px] font-mono text-slate-400">Threshold Breaches</span>
              <span
                className={`text-sm font-mono font-bold ${
                  telemetry.enrichedCustomers.some((c) => c.isBreached)
                    ? 'text-rose-400'
                    : 'text-emerald-400'
                }`}
              >
                {telemetry.enrichedCustomers.filter((c) => c.isBreached).length} /{' '}
                {telemetry.enrichedCustomers.length}
              </span>
            </div>
            <div className="bg-slate-950/75 border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between">
              <span className="text-[11px] font-mono text-slate-400">Total Client Illusion Risk</span>
              <span className="text-sm font-mono font-bold text-amber-300">
                $
                {telemetry.enrichedCustomers
                  .reduce((acc, c) => acc + c.personalIllusionCost, 0)
                  .toFixed(2)}
                M
              </span>
            </div>
          </div>

          {/* Inline Add / Edit Customer Form */}
          {showAddCustomer && (
            <form
              onSubmit={handleSaveCustomer}
              className="mb-3 bg-slate-950/95 border border-cyan-500/40 rounded-xl p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-cyan-300 uppercase">
                  {editingCustomerId
                    ? `Edit Customer Profile (${editingCustomerId})`
                    : 'Register New IDCS Customer Profile'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddCustomer(false)}
                  className="text-slate-400 hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {customerFormError && (
                <div className="text-xs font-mono text-rose-300 bg-rose-500/15 border border-rose-500/40 rounded px-2.5 py-1.5">
                  {customerFormError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                <div>
                  <label className="block text-[10px] font-mono text-slate-400 mb-1">
                    user_name *
                  </label>
                  <input
                    type="text"
                    placeholder="@alex_mercer"
                    value={customerForm.user_name}
                    onChange={(e) =>
                      setCustomerForm({ ...customerForm, user_name: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono text-slate-400 mb-1">
                    email *
                  </label>
                  <input
                    type="email"
                    placeholder="alex@quantfund.io"
                    value={customerForm.email}
                    onChange={(e) => setCustomerForm({ ...customerForm, email: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono text-slate-400 mb-1">
                    phone *
                  </label>
                  <input
                    type="text"
                    placeholder="+1 (415) 555-0198"
                    value={customerForm.phone}
                    onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono text-slate-400 mb-1">
                    Subscribed Feed
                  </label>
                  <select
                    value={customerForm.sourceId}
                    onChange={(e) => setCustomerForm({ ...customerForm, sourceId: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                  >
                    <option value="SRC-ALPHA">SRC-ALPHA (Orderbook)</option>
                    <option value="SRC-BETA">SRC-BETA (Macro)</option>
                    <option value="SRC-GAMMA">SRC-GAMMA (Dark Pool)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-mono text-slate-400 mb-1">
                    Exposure ($M) / I_s Limit
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={customerForm.exposureM}
                      onChange={(e) =>
                        setCustomerForm({ ...customerForm, exposureM: e.target.value })
                      }
                      className="w-1/2 px-2 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs font-mono text-slate-100"
                      title="Exposure ($M)"
                    />
                    <input
                      type="number"
                      step="0.05"
                      min="0.1"
                      value={customerForm.alertThreshold}
                      onChange={(e) =>
                        setCustomerForm({ ...customerForm, alertThreshold: e.target.value })
                      }
                      className="w-1/2 px-2 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs font-mono text-slate-100"
                      title="Alert Threshold I_s"
                    />
                  </div>
                </div>

                <div className="flex items-end gap-2">
                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-500/50 text-xs font-mono font-semibold text-emerald-200 transition"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {editingCustomerId ? 'Update' : 'Save'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Customer Records Table */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse font-mono text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] text-slate-400 uppercase bg-slate-900/70">
                  <th className="py-2.5 px-3">ID / user_name</th>
                  <th className="py-2.5 px-3">email</th>
                  <th className="py-2.5 px-3">phone</th>
                  <th className="py-2.5 px-3">Subscribed Feed</th>
                  <th className="py-2.5 px-3 text-right">Exposure</th>
                  <th className="py-2.5 px-3 text-right">Live I_s / Limit</th>
                  <th className="py-2.5 px-3 text-right">Client Risk C_cust</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-6 text-center text-slate-500">
                      No matching customer records found.
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((cust) => (
                    <tr
                      key={cust.id}
                      className={`transition ${
                        cust.isBreached ? 'bg-rose-950/15 hover:bg-rose-950/25' : 'hover:bg-slate-900/40'
                      }`}
                    >
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-bold text-cyan-300">{cust.user_name}</div>
                        <div className="text-[10px] text-slate-500">
                          {cust.id} • {cust.tier}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-200">
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="w-3 h-3 text-slate-500" />
                          {cust.email}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-300">
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="w-3 h-3 text-slate-500" />
                          {cust.phone}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-200">
                          {cust.sourceId}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-right text-slate-200">
                        ${cust.exposureM.toFixed(1)}M
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-right">
                        <span
                          className={`font-bold ${
                            cust.isBreached ? 'text-rose-400' : 'text-emerald-300'
                          }`}
                        >
                          {cust.currentIllusion.toFixed(3)}
                        </span>
                        <span className="text-slate-500"> / {cust.alertThreshold.toFixed(2)}</span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-right font-semibold text-amber-300">
                        -${cust.personalIllusionCost.toFixed(2)}M
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-center">
                        {cust.sourceQuarantined ? (
                          <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-semibold">
                            FEED QUARANTINED
                          </span>
                        ) : cust.isBreached ? (
                          <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-semibold">
                            LIMIT EXCEEDED
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px]">
                            PROTECTED
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() =>
                              handleDispatchCustomerAlert(
                                cust,
                                cust.currentIllusion,
                                cust.personalIllusionCost
                              )
                            }
                            className="p-1.5 rounded bg-slate-900 hover:bg-amber-500/20 border border-slate-700 hover:border-amber-500/40 text-slate-300 hover:text-amber-300 transition"
                            title={`Dispatch SMS/Email Alert (${cust.alertsSent} sent)`}
                          >
                            <Send className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => openEditCustomerForm(cust)}
                            className="p-1.5 rounded bg-slate-900 hover:bg-sky-500/20 border border-slate-700 hover:border-sky-500/40 text-slate-300 hover:text-sky-300 transition"
                            title="Edit Customer Profile"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => handleDeleteCustomer(cust)}
                            className="p-1.5 rounded bg-slate-900 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-500/40 text-slate-300 hover:text-rose-300 transition"
                            title="Remove Customer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* =================================================================== */}
        {/* LAYER 6: MONITOR, REINSTATE & CONTROL LOOP AUDIT LOG                */}
        {/* =================================================================== */}
        <section className="bg-slate-900/60 border border-slate-800/90 rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200 font-mono text-[11px] font-semibold">
                LAYER 6
              </span>
              <h2 className="text-sm font-semibold tracking-wide uppercase text-slate-200 flex items-center gap-1.5">
                <Terminal className="w-4 h-4 text-emerald-400" />
                Immutable Provenance Audit & Reinstatement Ledger
              </h2>
            </div>
            <button
              onClick={() => setLogs([])}
              className="text-[11px] font-mono text-slate-400 hover:text-slate-200 transition"
            >
              Clear Console
            </button>
          </div>

          <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 max-h-40 overflow-y-auto space-y-1.5 font-mono text-xs">
            {logs.length === 0 ? (
              <div className="text-slate-500 text-center py-3">Awaiting telemetry events...</div>
            ) : (
              logs.map((entry) => {
                const badgeStyle = {
                  CRITICAL: 'text-rose-400 bg-rose-500/10 border-rose-500/30',
                  WARNING: 'text-amber-300 bg-amber-500/10 border-amber-500/30',
                  SUCCESS: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30',
                  INFO: 'text-sky-300 bg-sky-500/10 border-sky-500/30',
                }[entry.type];

                return (
                  <div
                    key={entry.id}
                    className="flex items-start gap-2.5 text-[11px] leading-relaxed border-b border-slate-900 pb-1 last:border-none"
                  >
                    <span className="text-slate-500 shrink-0">[{entry.time}]</span>
                    <span className={`px-1.5 py-0.2 rounded border text-[10px] shrink-0 ${badgeStyle}`}>
                      {entry.source}
                    </span>
                    <span className="text-slate-300">{entry.message}</span>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </main>

      {/* ===================================================================== */}
      {/* ARCHITECTURE BLUEPRINT & EQUATIONS REFERENCE MODAL                    */}
      {/* ===================================================================== */}
      {showBlueprint && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-3xl w-full max-h-[88vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-100">
                  IDCS Architecture & Mathematical Formulation
                </h3>
                <p className="text-xs font-mono text-slate-400">
                  Epistemic Gap Quantification & Quantum-Inspired Provenance Framework
                </p>
              </div>
              <button
                onClick={() => setShowBlueprint(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5">
                <h4 className="font-mono font-bold text-emerald-400 mb-1">
                  Core Epistemic Premise & Honest Caveat
                </h4>
                <p>
                  Every data feed provides an <em>appearance</em> of the market, and every physical model provides an{' '}
                  <em>interpretation</em>. The <strong>Illusion</strong> is the measurable divergence between observed
                  data, model consensus, and underlying reality. While QKD (BB84/E91) and simulated Bell-pair
                  teleportation enforce tamper-evident, no-cloning state transfer across compute nodes, the
                  quantum-to-financial mapping in Layer 3 serves as a calibrated Bayesian analogy rather than
                  superluminal signaling.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono">
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
                  <div className="text-sky-400 font-bold mb-1">Layer 0: QKD & No-Cloning</div>
                  <p className="text-[11px] text-slate-400">
                    • BB84 QBER &gt; 11% triggers automatic source quarantine.
                    <br />• Teleportation fidelity F &lt; 0.90 flags channel decoherence.
                    <br />• State snapshots invalidate source copies upon hash commit.
                  </p>
                </div>

                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
                  <div className="text-amber-400 font-bold mb-1">Layer 2: Statistical Physics</div>
                  <p className="text-[11px] text-slate-400">
                    • Gibbs Weights: w_m = exp(−β·L_m) / Z
                    <br />• Free Energy: F = −(1/β)·ln Z
                    <br />• Rising autocorrelation ρ(1) & susceptibility χ signal critical phase transitions.
                  </p>
                </div>

                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
                  <div className="text-purple-400 font-bold mb-1">Layer 3: Illusion Index (I_s)</div>
                  <p className="text-[11px] text-slate-400">
                    I_s = D_KL(P_ens ‖ P_obs) + λ₁·QBER_s + λ₂·(1 − F_tel) + λ₃·S_model
                    <br />• Tracks reflexive back-action when order execution perturbs P_obs.
                  </p>
                </div>

                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3">
                  <div className="text-cyan-400 font-bold mb-1">Layer 4: Customer Registry</div>
                  <p className="text-[11px] text-slate-400">
                    • Tracks subscriber user_name, email, phone, exposure ($M), and feed bindings.
                    <br />• Dispatches real-time SMS/email advisories when I_s breaches client limits.
                  </p>
                </div>

                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3 md:col-span-2">
                  <div className="text-emerald-400 font-bold mb-1">Layer 5 & 6: Financial Impact & Reinstatement</div>
                  <p className="text-[11px] text-slate-400">
                    • Illusion Cost: C_s ≈ I_s × Exposure × κ | Net Source ROI = VoI_s − C_s − Cost_acq
                    <br />• Dynamically scales notional allocation, 95% CVaR budget, and hash-verified state rollback.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}