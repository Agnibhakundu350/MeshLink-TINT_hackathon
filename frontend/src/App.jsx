import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity,
  Bell,
  BrainCircuit,
  CheckCircle2,
  CloudOff,
  Lock,
  MapPin,
  Network,
  Radio,
  Router,
  Send,
  Satellite,
  ShieldAlert,
  ShieldCheck,
  Siren,
  WifiOff,
  Zap
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import "leaflet/dist/leaflet.css";
import "./index.css";
import MeshNodeMap from "./components/MeshNodeMap";
import MeshGraph from "./components/MeshGraph";
import BluetoothMeshCommunicator from "./components/BluetoothMeshCommunicator";

const scenarios = {
  sos: {
    label: "Send SOS Packet",
    emergency: "SOS MESH PACKET RECEIVED",
    severity: "CRITICAL",
    priority: "CRITICAL",
    risk: 92,
    confidence: 96,
    node: "NODE-A",
    impact: "SOS packet created locally, encrypted, authenticated, and routed to rescue command without cloud transmission.",
    prediction: "AI predicts resilient packet delivery through available peer nodes.",
    recommendation: "Keep decentralized mesh route active. Prioritize SOS packets and mirror emergency broadcasts across verified nodes.",
    actions: ["Verify encrypted packet receipt", "Keep P2P route open", "Mirror packet across active relays", "Notify rescue dashboard", "Maintain offline mesh heartbeat"],
    overlayCritical: true,
    deltas: { deliveryRate: -2, routeStability: -3, relayThroughput: 18, networkLoad: 14, packetLoss: 2 },
    icon: Siren
  },
  location: {
    label: "Share Location Packet",
    emergency: "LOCATION PACKET SHARED",
    severity: "WARNING",
    priority: "MEDIUM",
    risk: 58,
    confidence: 94,
    node: "NODE-A",
    impact: "Live node coordinates packaged into an encrypted location packet and delivered to RESCUE-HQ.",
    prediction: "AI predicts stable peer-to-peer route continuity for location sharing.",
    recommendation: "Keep location route mirrored across verified relay nodes until rescue acknowledgement is complete.",
    actions: ["Verify location packet receipt", "Keep P2P route open", "Mirror packet across active relays", "Notify rescue dashboard", "Maintain offline mesh heartbeat"],
    deltas: { deliveryRate: 0, routeStability: 1, relayThroughput: 8, networkLoad: 7, packetLoss: 0 },
    icon: MapPin
  },
  broadcast: {
    label: "Send Emergency Broadcast",
    emergency: "EMERGENCY BROADCAST INITIATED",
    severity: "WARNING",
    priority: "HIGH",
    risk: 64,
    confidence: 95,
    node: "NODE-A",
    impact: "Emergency broadcast packet replicated locally and delivered to all active verified mesh nodes.",
    prediction: "AI predicts successful broadcast delivery across active peers.",
    recommendation: "Keep broadcast fanout active and prioritize acknowledgements from rescue-adjacent nodes.",
    actions: ["Verify broadcast acknowledgements", "Keep P2P route open", "Mirror packet across active relays", "Notify rescue dashboard", "Maintain offline mesh heartbeat"],
    deltas: { deliveryRate: -1, routeStability: -1, relayThroughput: 24, networkLoad: 21, packetLoss: 1 },
    icon: Radio
  },
  internet: {
    label: "Simulate Internet Outage",
    emergency: "INTERNET OUTAGE DETECTED",
    severity: "CRITICAL",
    priority: "HIGH",
    risk: 79,
    confidence: 95,
    node: "RELAY-01",
    impact: "Internet unavailable; local peer relay mode continues encrypted packet transfer.",
    prediction: "AI predicts mesh communication remains available through decentralized routing.",
    recommendation: "Switch to offline peer-to-peer relay and continue rescue communication locally.",
    actions: ["Verify encrypted packet receipt", "Keep P2P route open", "Mirror packet across active relays", "Notify rescue dashboard", "Maintain offline mesh heartbeat"],
    deltas: { deliveryRate: -3, routeStability: -4, relayThroughput: 12, networkLoad: 18, packetLoss: 2 },
    icon: WifiOff
  },
  failure: {
    label: "Simulate Node Failure",
    emergency: "NODE DISCONNECTED - SELF HEALING ACTIVE",
    severity: "CRITICAL",
    priority: "HIGH",
    risk: 74,
    confidence: 93,
    node: "NODE-B",
    impact: "NODE-B is offline. Self-healing route recalculation keeps packets moving through alternate peers.",
    prediction: "AI predicts temporary relay congestion while route tables converge.",
    recommendation: "Activate self-healing mesh reroute, isolate the offline node, and route packets through NODE-E.",
    actions: ["Verify encrypted packet receipt", "Keep P2P route open", "Mirror packet across active relays", "Notify rescue dashboard", "Maintain offline mesh heartbeat"],
    deltas: { deliveryRate: -5, routeStability: -8, relayThroughput: -16, networkLoad: 12, packetLoss: 4 },
    icon: WifiOff
  },
  restore: {
    label: "Restore Mesh Network",
    emergency: "MESH RECOVERY COMPLETED",
    severity: "NORMAL",
    priority: "LOW",
    risk: 28,
    confidence: 86,
    node: "AI-CORE",
    impact: "All verified nodes returned to nominal route availability. Local mesh remains ready for disconnected operation.",
    prediction: "AI predicts stable rescue communication coverage across the active mesh.",
    recommendation: "Maintain local mesh autonomy and continue network telemetry.",
    actions: ["Verify encrypted packet receipt", "Keep P2P route open", "Mirror packet across active relays", "Notify rescue dashboard", "Maintain offline mesh heartbeat"],
    deltas: { deliveryRate: 4, routeStability: 6, relayThroughput: 10, networkLoad: -12, packetLoss: -3 },
    icon: Router
  }
};

const initialIntel = {
  emergency: "MESH RESCUE GRID NOMINAL",
  severity: "NORMAL",
  priority: "LOW",
  risk: 28,
  confidence: 86,
  node: "AI-CORE",
  impact: "All rescue services nominal. Local mesh is ready for disconnected operation.",
  prediction: "AI predicts stable rescue communication coverage across the active mesh.",
  recommendation: "Keep decentralized mesh route active. Prioritize SOS packets and mirror emergency broadcasts across all verified nodes."
};

const defaultEmergencies = [
  {
    id: "default-sos",
    time: "Live",
    node: "NODE-A",
    emergency: "SOS Mesh Packet Received",
    priority: "CRITICAL",
    risk: 92,
    severity: "CRITICAL",
    impact: "Encrypted SOS packet delivered to RESCUE-HQ."
  },
  {
    id: "default-location",
    time: "Live",
    node: "NODE-A",
    emergency: "Location Packet Shared",
    priority: "MEDIUM",
    risk: 58,
    severity: "WARNING",
    impact: "Live location shared over local peer relay."
  },
  {
    id: "default-outage",
    time: "Live",
    node: "RELAY-01",
    emergency: "Internet Outage Detected",
    priority: "HIGH",
    risk: 79,
    severity: "CRITICAL",
    impact: "Cloud unavailable; local relay mode enabled."
  },
  {
    id: "default-failure",
    time: "Live",
    node: "NODE-B",
    emergency: "Node Failure Detected",
    priority: "HIGH",
    risk: 74,
    severity: "WARNING",
    impact: "NODE-B offline; route recalculated."
  },
  {
    id: "default-reroute",
    time: "Live",
    node: "NODE-D",
    emergency: "Self-Healing Route Recalculated",
    priority: "MEDIUM",
    risk: 47,
    severity: "WARNING",
    impact: "Route table updated through verified relay nodes."
  }
];

const normalTelemetry = [
  { time: "T-11", deliveryRate: 96, routeStability: 94, relayThroughput: 188, networkLoad: 42, packetLoss: 2 },
  { time: "T-10", deliveryRate: 97, routeStability: 95, relayThroughput: 194, networkLoad: 44, packetLoss: 2 },
  { time: "T-09", deliveryRate: 97, routeStability: 95, relayThroughput: 202, networkLoad: 45, packetLoss: 1 },
  { time: "T-08", deliveryRate: 98, routeStability: 96, relayThroughput: 205, networkLoad: 43, packetLoss: 1 },
  { time: "T-07", deliveryRate: 98, routeStability: 96, relayThroughput: 211, networkLoad: 46, packetLoss: 1 },
  { time: "T-06", deliveryRate: 97, routeStability: 95, relayThroughput: 208, networkLoad: 48, packetLoss: 2 },
  { time: "T-05", deliveryRate: 98, routeStability: 96, relayThroughput: 214, networkLoad: 47, packetLoss: 1 },
  { time: "T-04", deliveryRate: 99, routeStability: 97, relayThroughput: 218, networkLoad: 45, packetLoss: 1 },
  { time: "T-03", deliveryRate: 98, routeStability: 97, relayThroughput: 214, networkLoad: 44, packetLoss: 1 },
  { time: "T-02", deliveryRate: 98, routeStability: 97, relayThroughput: 216, networkLoad: 43, packetLoss: 1 },
  { time: "T-01", deliveryRate: 99, routeStability: 98, relayThroughput: 220, networkLoad: 42, packetLoss: 0 },
  { time: "Now", deliveryRate: 98, routeStability: 97, relayThroughput: 214, networkLoad: 44, packetLoss: 1 }
];

const meshNodes = {
  "NODE-A": { label: "NODE-A", lat: 22.5726, lng: 88.3639, zone: "North Gate" },
  "NODE-B": { label: "NODE-B", lat: 22.5731, lng: 88.3644, zone: "Medical Corridor" },
  "NODE-C": { label: "NODE-C", lat: 22.5742, lng: 88.365, zone: "East Shelter" },
  "NODE-D": { label: "NODE-D", lat: 22.5718, lng: 88.3628, zone: "Relay Tower" },
  "NODE-E": { label: "NODE-E", lat: 22.575, lng: 88.3662, zone: "Victim Beacon" },
  "NODE-F": { label: "NODE-F", lat: 22.5709, lng: 88.3619, zone: "Outer Perimeter" },
  "RESCUE-HQ": { label: "RESCUE-HQ", lat: 22.5792, lng: 88.3725, zone: "Command Post" }
};

const meshNodeIds = ["NODE-A", "NODE-B", "NODE-C", "NODE-D", "NODE-E", "NODE-F"];
const messageTypes = ["SOS", "Text", "LOCATION", "Broadcast"];
const packetStatuses = ["CREATED", "ENCRYPTED", "ROUTING", "RELAYING", "DELIVERED"];

const meshLinks = {
  "NODE-A": ["NODE-B", "NODE-E", "NODE-C"],
  "NODE-B": ["NODE-A", "NODE-D"],
  "NODE-C": ["NODE-A", "NODE-D", "NODE-F"],
  "NODE-D": ["NODE-B", "NODE-C", "NODE-E", "NODE-F", "RESCUE-HQ"],
  "NODE-E": ["NODE-A", "NODE-D"],
  "NODE-F": ["NODE-C", "NODE-D"],
  "RESCUE-HQ": ["NODE-D"]
};

function computeRoute(from, to, failedNodes) {
  if (to === "BROADCAST") return [from];

  const offline = new Set(failedNodes);
  if (offline.has(from) || offline.has(to)) return [];

  const queue = [[from]];
  const visited = new Set([from]);

  while (queue.length > 0) {
    const route = queue.shift();
    const node = route[route.length - 1];
    if (node === to) return route;

    for (const next of meshLinks[node] || []) {
      if (visited.has(next) || offline.has(next)) continue;
      visited.add(next);
      queue.push([...route, next]);
    }
  }

  return [];
}

function makePacketId(sequence) {
  return `A${String(sequence).padStart(3, "0")}`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function makeTelemetry(previous, intel) {
  const last = previous[previous.length - 1] || {
    deliveryRate: 98,
    routeStability: 97,
    relayThroughput: 214,
    networkLoad: 44,
    packetLoss: 1
  };
  const drift = intel.severity === "CRITICAL" ? 6 : intel.severity === "WARNING" ? 3 : 1;

  return {
    time: new Date().toLocaleTimeString([], { minute: "2-digit", second: "2-digit" }),
    deliveryRate: clamp(last.deliveryRate + (Math.random() * drift - drift / 1.8), 78, 100),
    routeStability: clamp(last.routeStability + (Math.random() * drift - drift / 1.6), 70, 100),
    relayThroughput: clamp(last.relayThroughput + (Math.random() * drift * 5 - drift * 2), 90, 280),
    networkLoad: clamp(last.networkLoad + (Math.random() * drift * 2 - drift), 10, 100),
    packetLoss: clamp(last.packetLoss + (Math.random() * drift - drift / 2), 0, 18)
  };
}

function buildEvent(scenario) {
  return {
    id: crypto.randomUUID(),
    time: new Date().toLocaleTimeString(),
    node: scenario.node,
    emergency: scenario.label,
    priority: scenario.priority,
    risk: scenario.risk,
    severity: scenario.severity,
    impact: scenario.impact
  };
}

function buildAlert(message, severity = "NORMAL") {
  return {
    id: crypto.randomUUID(),
    time: new Date().toLocaleTimeString(),
    message,
    severity
  };
}

function Header({ internetOffline, meshOnline, activeNodeCount }) {
  const badges = [
    { label: "INTERNET", value: internetOffline ? "OFFLINE" : "ONLINE", tone: internetOffline ? "red" : "green", icon: WifiOff },
    { label: "CLOUD", value: internetOffline ? "UNAVAILABLE" : "AVAILABLE", tone: internetOffline ? "red" : "green", icon: CloudOff },
    { label: "MESH NETWORK", value: meshOnline ? "ACTIVE" : "DEGRADED", tone: "cyan", icon: Network },
    { label: "AI ENGINE", value: "RUNNING", tone: "cyan", icon: BrainCircuit },
    { label: "RESCUE NODES", value: `${activeNodeCount}/6 ONLINE`, tone: activeNodeCount < 6 ? "amber" : "green", icon: Radio },
    { label: "EDGE AI", value: "CONNECTED", tone: "green", icon: Satellite }
  ];

  return (
    <header className="ares-header">
      <div>
        <div className="text-xs font-black uppercase tracking-[0.32em] text-cyan-300">ARES</div>
        <h1 className="mt-1 text-3xl font-black uppercase text-white md:text-5xl">ARES MeshLink</h1>
        <p className="mt-2 text-sm font-bold text-slate-400">Autonomous Offline Emergency Communication Simulator</p>
      </div>
      <div className="ares-status-pills">
        {badges.map(({ label, value, tone, icon: Icon }) => (
          <motion.div
            key={label}
            className={`ares-badge ares-badge-${tone}`}
            animate={{ boxShadow: ["0 0 0 rgba(34,211,238,0)", "0 0 18px rgba(34,211,238,.28)", "0 0 0 rgba(34,211,238,0)"] }}
            transition={{ duration: 1.8, repeat: Infinity }}
          >
            <span className="live-dot" />
            <Icon size={15} />
            <span>{label}: {value}</span>
          </motion.div>
        ))}
      </div>
    </header>
  );
}

function MetricCard({ icon: Icon, title, value, suffix = "", tone = "cyan" }) {
  const iconColor = {
    cyan: "text-cyan-300",
    amber: "text-amber-300",
    red: "text-rose-300",
    green: "text-emerald-300"
  }[tone] || "text-cyan-300";

  return (
    <motion.div whileHover={{ y: -4, scale: 1.015 }} className={`ares-card ares-glow-${tone}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">{title}</span>
        <Icon size={20} className={iconColor} />
      </div>
      <motion.div key={`${value}-${suffix}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5 text-4xl font-black text-white">
        {value}{suffix}
      </motion.div>
    </motion.div>
  );
}

function TelemetryPanel({ data, latest }) {
  const current = data[data.length - 1];
  const metrics = [
    ["Packet Delivery Rate", `${current.deliveryRate}%`, Network],
    ["Average Relay Latency", `${latest.severity === "CRITICAL" ? "1.4" : "0.8"}s`, Activity],
    ["Relay Throughput", `${current.relayThroughput} packets/min`, Radio],
    ["Message Queue", `${latest.severity === "CRITICAL" ? 18 : 12} packets`, Bell],
    ["Node Availability", `${latest.node === "NODE-B" ? "5/6" : "6/6"} nodes`, ShieldCheck],
    ["Route Stability", `${current.routeStability}%`, Router]
  ];

  return (
    <section className={`ares-card ${latest.severity === "CRITICAL" ? "ares-critical-panel" : ""}`}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="ares-section-title">Mesh Network Telemetry</h2>
        <span className="ares-live-pill">STREAMING LOCAL MESH</span>
      </div>
      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        {metrics.map(([label, value, Icon]) => (
          <motion.div key={`${label}-${current.time}`} className="telemetry-tile rounded-md border border-slate-800 bg-slate-950/80 p-3" initial={{ borderColor: "rgba(34,211,238,.65)" }} animate={{ opacity: [0.82, 1, 0.82], borderColor: "rgba(30,41,59,1)" }} transition={{ duration: 1.4 }}>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-500"><Icon size={14} className="text-cyan-300" />{label}</div>
            <div className="mt-2 text-xl font-black text-white">{value}</div>
          </motion.div>
        ))}
      </div>
      <div className="mt-5 h-72">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
            <XAxis dataKey="time" stroke="#64748b" tickLine={false} />
            <YAxis stroke="#64748b" tickLine={false} />
            <Tooltip contentStyle={{ background: "#07111f", border: "1px solid #164e63", borderRadius: 6 }} />
            <Line name="Delivery Rate" type="monotone" dataKey="deliveryRate" stroke="#22d3ee" strokeWidth={2} dot={false} />
            <Line name="Route Stability" type="monotone" dataKey="routeStability" stroke="#34d399" strokeWidth={2} dot={false} />
            <Line name="Relay Throughput" type="monotone" dataKey="relayThroughput" stroke="#fbbf24" strokeWidth={2} dot={false} />
            <Line name="Network Load" type="monotone" dataKey="networkLoad" stroke="#a78bfa" strokeWidth={2} dot={false} />
            <Line name="Packet Loss" type="monotone" dataKey="packetLoss" stroke="#fb7185" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function AnalysisPanel({ intel }) {
  const critical = intel.severity === "CRITICAL";
  const warning = intel.severity === "WARNING";

  return (
    <section className={`ares-card ${critical ? "ares-critical-panel" : warning ? "ares-warning-panel" : ""}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="ares-section-title">AI Mesh Intelligence</h2>
        <span className={`ares-priority ${critical ? "bg-rose-500/15 text-rose-200 border-rose-400/40" : warning ? "bg-amber-500/15 text-amber-200 border-amber-400/40" : "bg-emerald-500/10 text-emerald-200 border-emerald-400/30"}`}>{intel.severity}</span>
      </div>
      <motion.div key={intel.emergency} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} className="mt-7 text-3xl font-black uppercase leading-tight text-white">
        {intel.emergency}
      </motion.div>
      <div className="mt-4 rounded-md border border-slate-800 bg-slate-950/70 p-4">
        <div className="text-xs font-black uppercase tracking-[0.18em] text-slate-500">Estimated Impact</div>
        <p className="mt-2 text-base font-semibold leading-7 text-slate-100">{intel.impact}</p>
      </div>
      <div className="mt-3 rounded-md border border-cyan-400/20 bg-cyan-400/5 p-4">
        <div className="text-xs font-black uppercase tracking-[0.18em] text-cyan-300">AI Escalation Prediction</div>
        <p className="mt-2 text-base font-semibold leading-7 text-cyan-50">{intel.prediction}</p>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-2 flex justify-between text-xs font-black uppercase tracking-[0.16em] text-slate-400"><span>Communication Risk</span><span>{intel.risk}%</span></div>
          <div className="h-3 overflow-hidden rounded-full bg-slate-900"><motion.div className="h-full bg-rose-400" animate={{ width: `${intel.risk}%` }} /></div>
        </div>
        <div>
          <div className="mb-2 flex justify-between text-xs font-black uppercase tracking-[0.16em] text-slate-400"><span>AI Confidence</span><span>{intel.confidence}%</span></div>
          <div className="grid grid-cols-12 gap-1">
            {Array.from({ length: 12 }).map((_, index) => <span key={index} className={`h-3 rounded-sm ${index < Math.round(intel.confidence / 8.34) ? "bg-cyan-300" : "bg-slate-800"}`} />)}
          </div>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-md border border-slate-800 bg-slate-950/70 p-3">
          <div className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">Event Node</div>
          <div className="mt-2 text-xl font-black text-cyan-200">{intel.node}</div>
        </div>
        <div className="rounded-md border border-slate-800 bg-slate-950/70 p-3">
          <div className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">Rescue Priority</div>
          <div className={`mt-2 text-xl font-black ${critical ? "text-rose-300" : warning ? "text-amber-300" : "text-emerald-300"}`}>{intel.priority}</div>
        </div>
      </div>
      <div className="mt-6 rounded-md border border-cyan-400/20 bg-cyan-400/5 p-4">
        <div className="text-xs font-black uppercase tracking-[0.18em] text-cyan-300">Autonomous Recommendation Engine</div>
        <p className="mt-3 text-lg font-semibold leading-7 text-white">{intel.recommendation}</p>
      </div>
    </section>
  );
}

function TriggerPanel({ onTrigger, onInternetFailure, activeTrigger }) {
  return (
    <section className="ares-card">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="ares-section-title">Emergency Trigger Panel</h2>
        <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} onClick={onInternetFailure} className={`internet-outage-button ${activeTrigger === "internet" ? "trigger-fired" : ""}`}>
          Simulate Internet Outage
        </motion.button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-7">
        {Object.entries(scenarios).map(([key, scenario]) => {
          const Icon = scenario.icon;
          return (
            <motion.button key={key} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} onClick={() => onTrigger(key)} className={`flex min-h-12 items-center justify-center gap-2 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm font-black text-slate-100 transition hover:border-cyan-300 hover:bg-cyan-400/10 ${activeTrigger === key ? "trigger-fired" : ""}`}>
              <Icon size={16} />
              {scenario.label}
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}

function MeshMessageConsole({
  failedNodes,
  internetOffline,
  onSendPacket,
  onToggleNode,
  onRunDemo,
  activePacket,
  packets,
  activeHopIndex,
  demoRunning
}) {
  const [fromNode, setFromNode] = useState("NODE-A");
  const [toNode, setToNode] = useState("RESCUE-HQ");
  const [message, setMessage] = useState("SOS: trapped civilians need immediate rescue corridor.");
  const [messageType, setMessageType] = useState("SOS");
  const failedSet = new Set(failedNodes);
  const latestPacket = activePacket || packets[0];

  function submit(event) {
    event.preventDefault();
    onSendPacket({
      from: fromNode,
      to: toNode,
      type: messageType,
      message: message.trim() || `${messageType} packet from ${fromNode}`
    });
  }

  return (
    <section className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
      <form onSubmit={submit} className="ares-card">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="ares-section-title">Mesh Message Console</h2>
          <div className="flex flex-wrap gap-2">
            <span className="mesh-security-badge"><Lock size={13} />Encrypted Packet</span>
            <span className="mesh-security-badge"><ShieldCheck size={13} />Device Authenticated</span>
            <span className="mesh-security-badge"><WifiOff size={13} />Offline Secure Mode</span>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <label className="mesh-field">
            <span>From Node</span>
            <select value={fromNode} onChange={(event) => setFromNode(event.target.value)}>
              {meshNodeIds.map((node) => <option key={node} value={node}>{node}</option>)}
            </select>
            <span>{meshNodes[fromNode].lat.toFixed(4)}° N, {meshNodes[fromNode].lng.toFixed(4)}° E</span>
          </label>
          <label className="mesh-field">
            <span>To Node</span>
            <select value={toNode} onChange={(event) => setToNode(event.target.value)}>
              {["RESCUE-HQ", "BROADCAST", ...meshNodeIds.filter((node) => node !== fromNode)].map((node) => <option key={node} value={node}>{node}</option>)}
            </select>
          </label>
          <label className="mesh-field">
            <span>Message Type</span>
            <select value={messageType} onChange={(event) => setMessageType(event.target.value)}>
              {messageTypes.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
          </label>
          <div className="rounded-md border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">Offline Readiness</div>
            <div className={`mt-2 text-xl font-black ${internetOffline ? "text-emerald-300" : "text-cyan-200"}`}>
              {internetOffline ? "INTERNET OFFLINE / MESH ACTIVE" : "INTERNET ONLINE / MESH PRIMARY"}
            </div>
          </div>
        </div>

        <label className="mesh-field mt-3">
          <span>Message</span>
          <textarea rows={4} value={message} onChange={(event) => setMessage(event.target.value)} />
        </label>

        <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} type="submit" className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-md border border-cyan-300/60 bg-cyan-400/12 px-4 text-sm font-black uppercase tracking-[0.14em] text-cyan-100 shadow-[0_0_24px_rgba(34,211,238,0.16)]">
          <Send size={16} />
          Send Message
        </motion.button>
        <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} type="button" disabled={demoRunning} onClick={onRunDemo} className={`mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-md border px-4 text-xs font-black uppercase tracking-[0.14em] transition ${demoRunning ? "border-amber-300/50 bg-amber-400/10 text-amber-100" : "border-emerald-300/50 bg-emerald-400/10 text-emerald-100 hover:border-emerald-200"}`}>
          <Zap size={15} />
          {demoRunning ? "Full Mesh Demo Running" : "Run Full Mesh Demo"}
        </motion.button>
      </form>

      <section className="ares-card">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="ares-section-title">Multi-Hop Routing Visualization</h2>
          <span className="ares-live-pill">P2P RELAY</span>
        </div>
        <div className="mb-4 grid gap-2 sm:grid-cols-2">
          {[
            ["Routing Engine", "Self-Healing Mesh Routing"],
            ["Algorithm", "Adaptive Multi-Hop Routing"],
            ["Fallback Mode", "Offline Peer-to-Peer Relay"],
            ["Security", "Encrypted + Authenticated Packet Transfer"]
          ].map(([label, value]) => (
            <div key={label} className="rounded-md border border-cyan-400/20 bg-slate-950/70 p-2">
              <div className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">{label}</div>
              <div className="mt-1 text-xs font-black uppercase tracking-[0.08em] text-cyan-100">{value}</div>
            </div>
          ))}
        </div>

        {latestPacket ? (
          <div className="space-y-4">
            <div className="rounded-md border border-cyan-400/20 bg-slate-950/70 p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <div><span className="mesh-mini-label">Packet</span><div className="font-mono text-xl font-black text-cyan-100">PACKET #{latestPacket.packetId}</div></div>
                <div><span className="mesh-mini-label">Timestamp</span><div className="text-sm font-black text-slate-100">{latestPacket.timestamp}</div></div>
                <div><span className="mesh-mini-label">Source</span><div className="text-sm font-black text-cyan-100">{latestPacket.sourceNode}</div></div>
                <div><span className="mesh-mini-label">Destination</span><div className="text-sm font-black text-cyan-100">{latestPacket.destinationNode}</div></div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-black uppercase tracking-[0.12em] text-slate-400">
                <span className="mesh-security-badge"><Lock size={13} />Encrypted ✓</span>
                <span>Encryption: {latestPacket.encryptionStatus}</span>
                <span>Auth Status: Verified Node</span>
                <span>Privacy: No cloud transmission</span>
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-100">{latestPacket.payload}</p>
            </div>

            <div className="grid gap-2 sm:grid-cols-5">
              {packetStatuses.map((status) => (
                <span key={status} className={`rounded-sm border px-2 py-2 text-center text-xs font-black uppercase tracking-[0.12em] ${packetStatuses.indexOf(status) <= packetStatuses.indexOf(latestPacket.deliveryStatus) ? "border-cyan-300/50 bg-cyan-400/10 text-cyan-100" : "border-slate-700 bg-slate-950 text-slate-500"}`}>
                  {status}
                </span>
              ))}
            </div>

            <div className="rounded-md border border-slate-800 bg-black/35 p-3">
              <div className="mb-2 text-xs font-black uppercase tracking-[0.16em] text-slate-500">Computed Route</div>
              <div className="flex flex-wrap items-center gap-2">
                {(latestPacket.route.length ? latestPacket.route : ["NO ROUTE"]).map((hop, index) => (
                  <React.Fragment key={`${latestPacket.id}-${hop}-${index}`}>
                    <span className={`rounded-sm border px-2 py-1 font-mono text-sm font-black ${index === activeHopIndex ? "border-emerald-300 bg-emerald-400/15 text-emerald-100" : "border-cyan-400/25 bg-cyan-400/10 text-cyan-100"}`}>{hop}</span>
                    {index < latestPacket.route.length - 1 && <span className="text-cyan-500">-&gt;</span>}
                  </React.Fragment>
                ))}
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {latestPacket.route.slice(1).map((hop, index) => (
                  <div key={`${latestPacket.packetId}-hop-${hop}-${index}`} className={`rounded-sm border px-2 py-2 text-xs font-black uppercase tracking-[0.1em] ${index < activeHopIndex ? "border-emerald-300/40 bg-emerald-400/10 text-emerald-100" : "border-slate-700 bg-slate-950 text-slate-500"}`}>
                    Hop {index + 1} {index < activeHopIndex ? "completed" : "pending"}
                  </div>
                ))}
              </div>
              {latestPacket.deliveryStatus === "DELIVERED" && (
                <div className="mt-3 rounded-sm border border-emerald-300/40 bg-emerald-400/10 px-3 py-2 text-sm font-black uppercase tracking-[0.12em] text-emerald-100">
                  Packet Delivered Successfully
                </div>
              )}
            </div>

            {latestPacket.reroute && (
              <div className="rounded-md border border-amber-300/30 bg-amber-400/10 p-3 text-sm font-black text-amber-100">
                <div>Mesh Failure Detected</div>
                <div>Node {latestPacket.reroute.failedNode} Offline</div>
                <div>Old Route: {latestPacket.reroute.oldRoute.join(" -> ")}</div>
                <div>Self-Healing Route Generated</div>
                <div>New Route Activated: {latestPacket.reroute.newRoute.join(" -> ")}</div>
              </div>
            )}

            {latestPacket.messageType === "LOCATION" && (
              <div className="grid gap-3 rounded-md border border-emerald-400/25 bg-emerald-400/5 p-3 sm:grid-cols-2">
                <div><span className="mesh-mini-label">Latitude</span><div className="text-lg font-black text-white">{latestPacket.location.lat.toFixed(4)}</div></div>
                <div><span className="mesh-mini-label">Longitude</span><div className="text-lg font-black text-white">{latestPacket.location.lng.toFixed(4)}</div></div>
                <div><span className="mesh-mini-label">Last Known Node</span><div className="text-lg font-black text-cyan-200">{latestPacket.sourceNode}</div></div>
                <div><span className="mesh-mini-label">Route to Rescue HQ</span><div className="text-sm font-black text-slate-100">{latestPacket.route.join(" -> ")}</div></div>
                <span className="sm:col-span-2 flex w-fit items-center gap-2 rounded-sm border border-emerald-300/50 bg-emerald-400/10 px-2 py-1 text-xs font-black uppercase tracking-[0.12em] text-emerald-100"><MapPin size={13} />Live Location Shared ✓</span>
                <span className="sm:col-span-2 text-sm font-black uppercase tracking-[0.12em] text-emerald-100">Source Coordinates: {latestPacket.location.lat.toFixed(4)}° N, {latestPacket.location.lng.toFixed(4)}° E</span>
                <span className="sm:col-span-2 text-sm font-black uppercase tracking-[0.12em] text-emerald-100">Delivered To: RESCUE-HQ</span>
                <span className="sm:col-span-2 text-sm font-black uppercase tracking-[0.12em] text-emerald-100">Route: {latestPacket.route.join(" -> ")}</span>
              </div>
            )}

            {latestPacket.destinationNode === "BROADCAST" && (
              <div className="rounded-md border border-amber-300/30 bg-amber-400/10 p-3 text-sm font-black text-amber-100">
                <div>Broadcast Started</div>
                <div className="mt-2 grid gap-1 sm:grid-cols-2">
                  {latestPacket.broadcastRecipients.map((node) => <span key={`${latestPacket.packetId}-${node}`}>{node} Received</span>)}
                </div>
                <div className="mt-2">Broadcast Success</div>
                <div>Delivered To {latestPacket.deliveredCount}/{latestPacket.activeRecipientCount} Active Nodes</div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-md border border-slate-800 bg-slate-950/70 p-6 text-sm font-semibold text-slate-400">No packet sent yet.</div>
        )}
      </section>

      <section className="ares-card xl:col-span-2">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <h2 className="ares-section-title">Node Failure Simulation</h2>
          <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">Disable NODE-B or NODE-C to force self-healing reroute</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {meshNodeIds.map((node) => {
            const down = failedSet.has(node);
            return (
              <motion.button key={node} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} type="button" onClick={() => onToggleNode(node)} className={`min-h-20 rounded-md border px-3 py-3 text-left transition ${down ? "border-rose-400/50 bg-rose-500/10 text-rose-100 opacity-70" : "border-cyan-400/25 bg-slate-950/80 text-cyan-100"}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black">{node}</span>
                  <span className={`h-2.5 w-2.5 rounded-full ${down ? "bg-rose-400" : "bg-emerald-400"}`} />
                </div>
                <div className="mt-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-400">{down ? "Inactive" : meshNodes[node].zone}</div>
              </motion.button>
            );
          })}
        </div>
        <div className="mt-4 grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
          <div className="rounded-md border border-cyan-400/20 bg-slate-950/70 p-3">
            <h3 className="text-xs font-black uppercase tracking-[0.16em] text-cyan-200">Mesh Security</h3>
            {["AES-256 Simulated Encryption", "End-To-End Protection", "No Cloud Transmission", "Offline Secure Mode"].map((item) => (
              <div key={item} className="mt-2 flex items-center gap-2 text-sm font-bold text-slate-100">
                <CheckCircle2 size={14} className="text-emerald-300" />
                {item}
              </div>
            ))}
          </div>
          <div className="rounded-md border border-slate-800 bg-slate-950/70 p-3">
            <h3 className="text-xs font-black uppercase tracking-[0.16em] text-cyan-200">Device Authentication</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {meshNodeIds.map((node) => (
                <span key={`auth-${node}`} className={`rounded-sm border px-2 py-2 text-xs font-black uppercase tracking-[0.1em] ${failedSet.has(node) ? "border-rose-400/40 bg-rose-500/10 text-rose-100" : "border-emerald-300/30 bg-emerald-400/10 text-emerald-100"}`}>
                  {node} {failedSet.has(node) ? "OFFLINE" : "✓ VERIFIED"}
                  <span className="mt-1 block text-[10px] text-slate-400">{meshNodes[node].lat.toFixed(4)}° N, {meshNodes[node].lng.toFixed(4)}° E</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>
    </section>
  );
}

function CompliancePanel({ internetOffline, failedNodes, packets }) {
  const hasDelivered = packets.some((packet) => packet.deliveryStatus === "DELIVERED");
  const hasBroadcast = packets.some((packet) => packet.destinationNode === "BROADCAST");
  const hasLocation = packets.some((packet) => packet.messageType === "LOCATION");
  const hasSos = packets.some((packet) => packet.messageType === "SOS");
  const items = [
    ["Offline Communication", internetOffline || hasDelivered],
    ["Peer-To-Peer Messaging", hasDelivered],
    ["Multi-Hop Relay", packets.some((packet) => packet.route.length > 2)],
    ["3+ Simulated Nodes", meshNodeIds.length >= 3],
    ["SOS Messaging", hasSos],
    ["Location Sharing", hasLocation],
    ["Network Failure Recovery", failedNodes.length > 0 || packets.some((packet) => packet.reroute)],
    ["Internet Outage Simulation", internetOffline],
    ["End-To-End Encryption", packets.length > 0],
    ["Device Authentication", true],
    ["Emergency Broadcast", hasBroadcast],
    ["Decentralized Routing", hasDelivered]
  ];

  return (
    <section className="ares-card">
      <h2 className="ares-section-title mb-4">MeshLink Requirement Status</h2>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-6">
        {items.map(([item, complete]) => (
          <div key={item} className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-black ${complete ? "border-emerald-400/20 bg-emerald-400/7 text-emerald-100" : "border-slate-700 bg-slate-950 text-slate-500"}`}>
            <CheckCircle2 size={15} className={complete ? "text-emerald-300" : "text-slate-600"} />
            {complete ? "✓ " : "WAIT "}
            {item}
          </div>
        ))}
      </div>
    </section>
  );
}

function EmergencyTable({ events }) {
  const priorityStyle = {
    LOW: "text-cyan-300",
    MEDIUM: "text-amber-300",
    HIGH: "text-rose-300",
    CRITICAL: "critical-blink text-rose-300"
  };
  const indicatorStyle = {
    LOW: "bg-cyan-300",
    MEDIUM: "bg-amber-300",
    HIGH: "bg-rose-400",
    CRITICAL: "bg-rose-400"
  };

  return (
    <section className="ares-card overflow-hidden">
      <h2 className="ares-section-title mb-4">Active Emergencies</h2>
      <div className="overflow-x-auto rounded-md border border-slate-800">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="bg-slate-950 text-xs uppercase tracking-[0.14em] text-slate-500">
            <tr><th className="px-3 py-3">Time</th><th className="px-3 py-3">Node</th><th className="px-3 py-3">Event</th><th className="px-3 py-3">Priority</th><th className="px-3 py-3">Network Risk</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-800 bg-[#07111f]">
            <AnimatePresence initial={false}>
              {events.slice(0, 8).map((event) => (
                <motion.tr key={event.id} initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className={`emergency-row ${event.priority === "CRITICAL" ? "emergency-row-critical" : ""}`}>
                  <td className="px-3 py-3 text-slate-400">{event.time}</td>
                  <td className="px-3 py-3 font-bold text-cyan-200">{event.node}</td>
                  <td className="px-3 py-3 font-semibold text-white">{event.emergency}</td>
                  <td className={`px-3 py-3 font-black ${priorityStyle[event.priority] || "text-cyan-300"}`}>
                    <span className={`mr-2 inline-block h-2.5 w-2.5 rounded-full ${indicatorStyle[event.priority] || "bg-cyan-300"}`} />
                    {event.priority}
                  </td>
                  <td className="px-3 py-3 font-black text-white">{event.risk}%</td>
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>
      </div>
    </section>
  );
}

function AlertFeed({ alerts }) {
  const feedRef = useRef(null);
  const colors = {
    NORMAL: "text-cyan-200",
    WARNING: "text-amber-200",
    CRITICAL: "text-rose-200"
  };

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [alerts]);

  return (
    <section className="ares-card">
      <h2 className="ares-section-title mb-4">Realtime Alert Feed</h2>
      <div ref={feedRef} className="h-80 space-y-2 overflow-hidden rounded-md border border-cyan-400/20 bg-black/45 p-3 font-mono text-sm">
        <AnimatePresence initial={false}>
          {alerts.slice(0, 8).map((alert) => (
            <motion.div key={alert.id} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className={colors[alert.severity] || "text-cyan-200"}>
              <span className="text-slate-500">[{alert.time}]</span> {alert.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </section>
  );
}

function Timeline({ alerts }) {
  return (
    <section className="ares-card">
      <h2 className="ares-section-title mb-4">Incident Timeline</h2>
      <div className="space-y-3">
        {alerts.slice(0, 5).map((alert, index) => (
          <div key={`timeline-${alert.id}`} className={`flex gap-3 rounded-md border bg-slate-950/80 px-3 py-3 ${index === 0 ? "timeline-newest border-cyan-400/40" : "border-slate-800"}`}>
            <span className="w-24 shrink-0 text-xs font-black text-cyan-300">{alert.time}</span>
            <span className="text-sm font-semibold text-slate-100">{alert.message}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function RecoveryActions({ intel }) {
  const actions = intel.actions || [
    "Verify encrypted packet receipt",
    "Keep P2P route open",
    "Mirror packet across active relays",
    "Notify rescue dashboard",
    "Maintain offline mesh heartbeat"
  ];

  return (
    <section className="ares-card">
      <h2 className="ares-section-title mb-4">Recovery Actions</h2>
      <ol className="space-y-3">
        {actions.map((action, index) => (
          <motion.li key={action} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-3 rounded-md border border-slate-800 bg-slate-950/80 px-3 py-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-cyan-400/10 text-sm font-black text-cyan-200">{index + 1}</span>
            <span className="font-semibold text-slate-100">{action}</span>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState("bluetooth-mesh");
  const [internetOffline, setInternetOffline] = useState(false);
  const [intel, setIntel] = useState(initialIntel);
  const [events, setEvents] = useState(defaultEmergencies);
  const [alerts, setAlerts] = useState([
    buildAlert("ARES edge AI booted; mesh simulation ready", "NORMAL"),
    buildAlert("Self-healing mesh network active", "NORMAL")
  ]);
  const [telemetry, setTelemetry] = useState(normalTelemetry);
  const [activeTrigger, setActiveTrigger] = useState(null);
  const [failedNodes, setFailedNodes] = useState([]);
  const [packets, setPackets] = useState([]);
  const [activePacket, setActivePacket] = useState(null);
  const [activeHopIndex, setActiveHopIndex] = useState(-1);
  const [demoRunning, setDemoRunning] = useState(false);
  const packetCounterRef = useRef(1);
  const failedNodesRef = useRef([]);

  const meshOnline = true;
  const activeEmergencies = events.filter((event) => event.priority !== "LOW").length;
  const activeNodeCount = meshNodeIds.length - failedNodes.length;

  useEffect(() => {
    failedNodesRef.current = failedNodes;
  }, [failedNodes]);

  useEffect(() => {
    if (!activePacket?.packetId || activePacket.route.length === 0) return undefined;

    setActiveHopIndex(0);
    const timers = [
      window.setTimeout(() => updatePacketStatus(activePacket.packetId, "ENCRYPTED", "Packet Encrypted"), 450),
      window.setTimeout(() => updatePacketStatus(activePacket.packetId, "ROUTING", "Packet Routed"), 950),
      window.setTimeout(() => updatePacketStatus(activePacket.packetId, "RELAYING", "Packet Relaying"), 1450),
      window.setTimeout(() => updatePacketStatus(activePacket.packetId, "DELIVERED", "Packet Delivered"), Math.max(2500, activePacket.route.length * 720))
    ];

    activePacket.route.forEach((_, index) => {
      timers.push(window.setTimeout(() => {
        setActiveHopIndex(index);
        if (index > 0) {
          setAlerts((current) => [
            buildAlert(`Hop ${index} completed: ${activePacket.route[index - 1]} to ${activePacket.route[index]}`, "NORMAL"),
            ...current
          ].slice(0, 18));
        }
      }, 1200 + index * 620));
    });

    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [activePacket?.packetId]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTelemetry((current) => [...current.slice(-17), makeTelemetry(current, intel)]);
      setAlerts((current) => [
        {
          id: crypto.randomUUID(),
          time: new Date().toLocaleTimeString(),
          message: internetOffline ? "Offline mesh heartbeat verified; SOS routing remains operational" : "Cloud link available; edge mesh remains primary",
          severity: "NORMAL"
        },
        ...current
      ].slice(0, 18));
    }, 2400);

    return () => window.clearInterval(timer);
  }, [intel, internetOffline]);

  function trigger(key) {
    const scenario = scenarios[key];
    setActiveTrigger(key);
    window.setTimeout(() => setActiveTrigger(null), 850);

    if (key === "restore") {
      resetDemo();
      return;
    }

    if (key === "internet") {
      simulateInternetFailure();
      return;
    }

    const next = { ...initialIntel, ...scenario };

    setIntel(next);
    setTelemetry((current) => {
      const last = current[current.length - 1];
      return [
        ...current.slice(-16),
        {
          time: new Date().toLocaleTimeString([], { minute: "2-digit", second: "2-digit" }),
          deliveryRate: clamp(last.deliveryRate + scenario.deltas.deliveryRate, 78, 100),
          routeStability: clamp(last.routeStability + scenario.deltas.routeStability, 70, 100),
          relayThroughput: clamp(last.relayThroughput + scenario.deltas.relayThroughput, 90, 280),
          networkLoad: clamp(last.networkLoad + scenario.deltas.networkLoad, 10, 100),
          packetLoss: clamp(last.packetLoss + scenario.deltas.packetLoss, 0, 18)
        }
      ];
    });

    const event = buildEvent(scenario);
    setEvents((current) => [event, ...current].slice(0, 16));
    setAlerts((current) => [
      buildAlert(`${scenario.label}: ${scenario.recommendation}`, scenario.severity),
      buildAlert(scenario.severity === "CRITICAL" ? "Emergency priority escalated; autonomous routing engaged" : "Mesh rerouting initiated", scenario.severity),
      ...current
    ].slice(0, 18));
  }

  function simulateInternetFailure() {
    setActiveTrigger("internet");
    window.setTimeout(() => setActiveTrigger(null), 850);

    const scenario = {
      ...scenarios.failure,
      label: "Internet Failure",
      emergency: "INTERNET FAILURE - MESH AUTONOMY VERIFIED",
      node: "RELAY-01",
      risk: 79,
      confidence: 95,
      impact: "Cloud connectivity lost. Local rescue mesh remains operational and continues SOS routing without internet.",
      prediction: "AI predicts 84% probability of regional rescue communication instability.",
      recommendation: "Keep rescue coordination on local mesh, verify packet propagation, and maintain offline command mode.",
      actions: ["Verify encrypted packet receipt", "Keep P2P route open", "Mirror packet across active relays", "Notify rescue dashboard", "Maintain offline mesh heartbeat"]
    };

    setInternetOffline(true);
    setIntel({ ...initialIntel, ...scenario });
    setEvents((current) => [buildEvent(scenario), ...current].slice(0, 16));
    setAlerts((current) => [
      buildAlert("Internet Connectivity Lost", "CRITICAL"),
      buildAlert("Switching To Decentralized Mesh Routing", "WARNING"),
      buildAlert("All Communications Continuing Offline", "NORMAL"),
      buildAlert("Mesh Active", "NORMAL"),
      ...current
    ].slice(0, 18));
  }

  function updatePacketStatus(packetId, deliveryStatus, alertMessage) {
    const encryptionStatus = deliveryStatus === "CREATED" ? "Pending" : "AES-256 Simulated Encryption";
    setPackets((current) => current.map((packet) => packet.packetId === packetId ? { ...packet, deliveryStatus, status: deliveryStatus, encryptionStatus } : packet));
    setActivePacket((current) => current?.packetId === packetId ? { ...current, deliveryStatus, status: deliveryStatus, encryptionStatus } : current);
    if (alertMessage) {
      setAlerts((current) => [
        buildAlert(`${alertMessage}: PACKET #${packetId}`, deliveryStatus === "DELIVERED" ? "NORMAL" : "WARNING"),
        ...current
      ].slice(0, 18));
    }
  }

  function sendPacket({ from, to, type, message, failedOverride = null, reroute = null }) {
    const activeFailures = failedOverride || failedNodesRef.current;
    const destination = to === "BROADCAST" ? "BROADCAST" : to;
    const route = destination === "BROADCAST"
      ? [from, ...meshNodeIds.filter((node) => node !== from && !activeFailures.includes(node))]
      : computeRoute(from, destination, activeFailures);
    const broadcastRecipients = destination === "BROADCAST" ? meshNodeIds.filter((node) => node !== from && !activeFailures.includes(node)) : [];
    const deliveredCount = destination === "BROADCAST" ? broadcastRecipients.length : route.length > 0 ? 1 : 0;
    const activeRecipientCount = destination === "BROADCAST" ? broadcastRecipients.length : 1;
    const oldRoute = destination === "BROADCAST" ? [] : computeRoute(from, destination, []);
    const autoReroute = reroute || (destination !== "BROADCAST" && activeFailures.some((node) => oldRoute.includes(node))
      ? { failedNode: activeFailures.find((node) => oldRoute.includes(node)), oldRoute, newRoute: route }
      : null);
    const packetId = makePacketId(packetCounterRef.current);
    packetCounterRef.current += 1;
    const packet = {
      id: packetId,
      packetId,
      sourceNode: from,
      destinationNode: destination,
      messageType: type,
      payload: type === "LOCATION" ? `${message} LAT:${meshNodes[from].lat} LNG:${meshNodes[from].lng}` : message,
      timestamp: new Date().toLocaleTimeString(),
      encryptionStatus: "Pending",
      deliveryStatus: "CREATED",
      from,
      to: destination,
      type,
      message,
      route,
      status: "CREATED",
      encryption: "AES-256 Simulated",
      authStatus: "Verified Node",
      privacy: "No cloud transmission",
      location: meshNodes[from],
      broadcastRecipients,
      deliveredCount,
      activeRecipientCount,
      reroute: autoReroute,
      createdAt: new Date().toLocaleTimeString()
    };

    setActivePacket(packet);
    setPackets((current) => [packet, ...current].slice(0, 8));

    const priority = type === "SOS" ? "CRITICAL" : type === "Broadcast" || destination === "BROADCAST" ? "HIGH" : "MEDIUM";
    setEvents((current) => [{
      id: crypto.randomUUID(),
      time: packet.timestamp,
      node: from,
      emergency: destination === "BROADCAST" ? "Emergency Broadcast" : `${type} Mesh Packet`,
      priority,
      risk: type === "SOS" ? 92 : 58,
      severity: priority === "CRITICAL" ? "CRITICAL" : "WARNING",
      impact: `${from} routed packet to ${destination} via ${route.join(" -> ")}`
    }, ...current].slice(0, 16));

    setIntel({
      ...initialIntel,
      emergency: type === "SOS" ? "RESCUE HQ RECEIVED OFFLINE SOS" : destination === "BROADCAST" ? "EMERGENCY BROADCAST PROPAGATED" : "MESH MESSAGE DELIVERED",
      severity: type === "SOS" ? "CRITICAL" : "WARNING",
      priority,
      risk: type === "SOS" ? 92 : 64,
      confidence: 96,
      node: from,
      impact: `PACKET #${packet.packetId} created locally, encrypted, authenticated, and relayed without cloud transmission.`,
      prediction: "AI predicts resilient packet delivery through available peer nodes.",
      recommendation: destination === "BROADCAST"
        ? `Emergency broadcast delivered to ${deliveredCount}/${activeRecipientCount} active nodes.`
        : `Maintain route ${route.join(" -> ")} and keep rescue command in offline secure mode.`,
      actions: ["Verify encrypted packet receipt", "Keep P2P route open", "Mirror packet across active relays", "Notify rescue dashboard"]
    });

    setAlerts((current) => [
      buildAlert("Packet Created", priority === "CRITICAL" ? "CRITICAL" : "WARNING"),
      buildAlert(destination === "BROADCAST" ? "Broadcast Started" : `Packet route calculated: ${route.join(" -> ")}`, "WARNING"),
      ...(type === "LOCATION" ? [buildAlert("Location Shared", "NORMAL")] : []),
      ...(destination === "BROADCAST" ? [buildAlert("Broadcast Completed", "NORMAL")] : []),
      ...current
    ].slice(0, 18));
  }

  function setNodeFailure(node, shouldFail) {
    const failing = shouldFail;
    const currentFailures = failedNodesRef.current;
    const alreadyFailed = currentFailures.includes(node);
    if ((failing && alreadyFailed) || (!failing && !alreadyFailed)) return;
    const nextFailed = failing ? [...currentFailures, node] : currentFailures.filter((item) => item !== node);
    setFailedNodes(nextFailed);
    failedNodesRef.current = nextFailed;

    if (failing) {
      const reroute = computeRoute("NODE-A", "RESCUE-HQ", nextFailed);
      setAlerts((current) => [
        buildAlert("Mesh Failure Detected", "CRITICAL"),
        buildAlert(`Node ${node} Offline`, "CRITICAL"),
        buildAlert("Route Recalculated", "WARNING"),
        buildAlert(`Self-Healing Route Generated: ${reroute.join(" -> ")}`, "NORMAL"),
        buildAlert("New Route Activated", "NORMAL"),
        ...current
      ].slice(0, 18));
    } else {
      setAlerts((current) => [
        buildAlert(`${node} restored. Mesh capacity expanded to ${meshNodeIds.length - nextFailed.length}/6 nodes.`, "NORMAL"),
        ...current
      ].slice(0, 18));
    }
  }

  function toggleNode(node) {
    setNodeFailure(node, !failedNodesRef.current.includes(node));
  }

  function resetDemo() {
    setInternetOffline(false);
    setIntel(initialIntel);
    setEvents(defaultEmergencies);
    setTelemetry(normalTelemetry);
    setFailedNodes([]);
    setPackets([]);
    setActivePacket(null);
    setActiveHopIndex(-1);
    setDemoRunning(false);
    packetCounterRef.current = 1;
    setAlerts([
      buildAlert("ARES reset complete; rescue mesh normal", "NORMAL"),
      buildAlert("Active emergencies cleared", "NORMAL")
    ]);
  }

  function runFullMeshDemo() {
    if (demoRunning) return;
    setDemoRunning(true);
    setAlerts((current) => [
      buildAlert("Full Mesh Demo Started", "NORMAL"),
      ...current
    ].slice(0, 18));

    const timers = [
      window.setTimeout(() => sendPacket({
        from: "NODE-A",
        to: "RESCUE-HQ",
        type: "SOS",
        message: "DEMO SOS: rescue request from NODE-A."
      }), 500),
      window.setTimeout(() => setNodeFailure("NODE-B", true), 5200),
      window.setTimeout(() => sendPacket({
        from: "NODE-A",
        to: "RESCUE-HQ",
        type: "SOS",
        message: "DEMO SOS: rerouted after NODE-B failure.",
        failedOverride: ["NODE-B"],
        reroute: {
          failedNode: "NODE-B",
          oldRoute: ["NODE-A", "NODE-B", "NODE-D", "RESCUE-HQ"],
          newRoute: ["NODE-A", "NODE-E", "NODE-D", "RESCUE-HQ"]
        }
      }), 9000),
      window.setTimeout(() => simulateInternetFailure(), 13200),
      window.setTimeout(() => sendPacket({
        from: "NODE-A",
        to: "RESCUE-HQ",
        type: "LOCATION",
        message: "DEMO LOCATION: live coordinates shared while offline.",
        failedOverride: ["NODE-B"]
      }), 16800),
      window.setTimeout(() => sendPacket({
        from: "NODE-A",
        to: "BROADCAST",
        type: "Broadcast",
        message: "DEMO BROADCAST: all active nodes acknowledge emergency.",
        failedOverride: ["NODE-B"]
      }), 21400),
      window.setTimeout(() => {
        setAlerts((current) => [
          buildAlert("Full Mesh Demo Success", "NORMAL"),
          ...current
        ].slice(0, 18));
        setDemoRunning(false);
      }, 28200)
    ];

    window.setTimeout(() => timers.forEach((timer) => window.clearTimeout(timer)), 31000);
  }

  const metrics = useMemo(() => [
    { icon: ShieldAlert, title: "Mesh Network Health", value: intel.severity === "CRITICAL" ? 82 : internetOffline ? 94 : 97, suffix: "%", tone: intel.severity === "CRITICAL" ? "red" : "cyan" },
    { icon: Siren, title: "Active Packets", value: Math.max(packets.length, activeEmergencies), tone: intel.severity === "CRITICAL" ? "red" : packets.length > 0 ? "amber" : "cyan" },
    { icon: Activity, title: "Communication Risk", value: intel.risk, suffix: "%", tone: intel.severity === "CRITICAL" ? "red" : "amber" },
    { icon: Network, title: "Active Mesh Nodes", value: `${activeNodeCount}/6`, tone: activeNodeCount < 6 ? "amber" : "cyan" }
  ], [activeEmergencies, activeNodeCount, intel, internetOffline, packets.length]);

  return (
    <main className={`ares-shell ${intel.severity === "CRITICAL" ? "ares-lockdown" : ""}`}>
      <Header internetOffline={internetOffline} meshOnline={meshOnline} activeNodeCount={activeNodeCount} />
      
      {/* Tactical Sub-Header Tab Bar */}
      <div className="flex border-b border-slate-800 bg-slate-950/60 px-4 py-2.5 gap-3 flex-wrap">
        <button
          onClick={() => setActiveTab("bluetooth-mesh")}
          className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider rounded transition-all duration-200 ${
            activeTab === "bluetooth-mesh"
              ? "bg-cyan-500/10 border border-cyan-400 text-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.18)]"
              : "border border-slate-800 text-slate-400 hover:text-slate-200"
          }`}
        >
          📶 BLUETOOTH P2P DISASTER PAGE
        </button>
        <button
          onClick={() => setActiveTab("ares-swarm")}
          className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider rounded transition-all duration-200 ${
            activeTab === "ares-swarm"
              ? "bg-cyan-500/10 border border-cyan-400 text-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.18)]"
              : "border border-slate-800 text-slate-400 hover:text-slate-200"
          }`}
        >
          🛰️ ARES COMMAND SWARM
        </button>
      </div>

      <AnimatePresence>
        {activeTab === "ares-swarm" && (intel.severity === "CRITICAL" || intel.overlayCritical) && (
          <motion.div className="ares-critical-overlay" initial={{ opacity: 0, y: -18, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -18, scale: 0.98 }}>
            <div>⚠ CRITICAL RESCUE EVENT ACTIVE</div>
            <div>Autonomous Coordination Enabled</div>
          </motion.div>
        )}
      </AnimatePresence>

      {activeTab === "bluetooth-mesh" ? (
        <BluetoothMeshCommunicator />
      ) : (
        <div className="ares-content grid gap-4 px-4 py-4 lg:px-5">
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {metrics.map((metric) => <MetricCard key={metric.title} {...metric} />)}
          </section>

          <section className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
            <TelemetryPanel data={telemetry} latest={intel} />
            <AnalysisPanel intel={intel} />
          </section>

          <section className="grid gap-4 xl:grid-cols-[1fr_1fr]">
            <MeshNodeMap intel={intel} internetOffline={internetOffline} />
            <MeshGraph intel={intel} failedNodes={failedNodes} activeRoute={activePacket?.route || []} activeHopIndex={activeHopIndex} broadcastRecipients={activePacket?.destinationNode === "BROADCAST" ? activePacket.route : []} />
          </section>

          <TriggerPanel onTrigger={trigger} onInternetFailure={simulateInternetFailure} activeTrigger={activeTrigger} />

          <MeshMessageConsole
            failedNodes={failedNodes}
            internetOffline={internetOffline}
            onSendPacket={sendPacket}
            onToggleNode={toggleNode}
            onRunDemo={runFullMeshDemo}
            activePacket={activePacket}
            packets={packets}
            activeHopIndex={activeHopIndex}
            demoRunning={demoRunning}
          />

          <section className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
            <EmergencyTable events={events} />
            <AlertFeed alerts={alerts} />
          </section>

          <CompliancePanel internetOffline={internetOffline} failedNodes={failedNodes} packets={packets} />

          <section className="grid gap-4 xl:grid-cols-2">
            <Timeline alerts={alerts} />
            <RecoveryActions intel={intel} internetOffline={internetOffline} />
          </section>
        </div>
      )}
    </main>
  );
}
