import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  Bluetooth,
  Radio,
  CheckCircle,
  HelpCircle,
  Info,
  MapPin,
  RefreshCw,
  Send,
  Shield,
  ShieldAlert,
  Signal,
  Siren,
  Slash,
  ToggleLeft,
  ToggleRight,
  WifiOff
} from "lucide-react";

// 6 Tactical Nodes
const initialNodesData = [
  { id: "NODE-A", label: "NODE-A", mac: "BT:7E:8A:90:01", role: "Origin / Edge", lat: 22.5726, lng: 88.3639, x: 60, y: 280 },
  { id: "NODE-B", label: "NODE-B", mac: "BT:7E:8A:90:02", role: "Peer / Relay", lat: 22.5731, lng: 88.3644, x: 160, y: 340 },
  { id: "NODE-C", label: "NODE-C", mac: "BT:7E:8A:90:03", role: "Peer / Relay", lat: 22.5742, lng: 88.3650, x: 140, y: 140 },
  { id: "NODE-D", label: "NODE-D", mac: "BT:7E:8A:90:04", role: "Peer / Relay", lat: 22.5718, lng: 88.3628, x: 240, y: 260 },
  { id: "RELAY-01", label: "RELAY-01", mac: "BT:7E:8A:90:10", role: "Gateway Relay", lat: 22.5750, lng: 88.3662, x: 280, y: 120 },
  { id: "RESCUE-HQ", label: "RESCUE-HQ", mac: "BT:7E:8A:90:99", role: "Command Hub", lat: 22.5792, lng: 88.3725, x: 360, y: 200 }
];

// Physical links between nodes
const initialLinks = [
  { source: "NODE-A", target: "NODE-B", distance: "210m" },
  { source: "NODE-A", target: "NODE-C", distance: "250m" },
  { source: "NODE-B", target: "NODE-D", distance: "140m" },
  { source: "NODE-C", target: "RELAY-01", distance: "180m" },
  { source: "NODE-D", target: "RELAY-01", distance: "170m" },
  { source: "RELAY-01", target: "RESCUE-HQ", distance: "230m" },
  { source: "NODE-D", target: "RESCUE-HQ", distance: "240m" } // Direct bypass link
];

// Graph topology representation
const meshLinksMap = {
  "NODE-A": ["NODE-B", "NODE-C"],
  "NODE-B": ["NODE-A", "NODE-D"],
  "NODE-C": ["NODE-A", "RELAY-01"],
  "NODE-D": ["NODE-B", "RELAY-01", "RESCUE-HQ"],
  "RELAY-01": ["NODE-C", "NODE-D", "RESCUE-HQ"],
  "RESCUE-HQ": ["RELAY-01", "NODE-D"]
};

// Routing path solver bypassing failed nodes using BFS
function solveMeshRoute(from, to, failedNodes) {
  const offline = new Set(failedNodes);
  if (offline.has(from) || offline.has(to)) return [];

  const queue = [[from]];
  const visited = new Set([from]);

  while (queue.length > 0) {
    const path = queue.shift();
    const node = path[path.length - 1];

    if (node === to) return path;

    for (const neighbor of meshLinksMap[node] || []) {
      if (!visited.has(neighbor) && !offline.has(neighbor)) {
        visited.add(neighbor);
        queue.push([...path, neighbor]);
      }
    }
  }
  return [];
}

export default function BluetoothMeshCommunicator() {
  const [theme, setTheme] = useState("dark"); // dark or light
  const [failedNodes, setFailedNodes] = useState([]);
  const [packetsRelayed, setPacketsRelayed] = useState(0);
  const [isScanning, setIsScanning] = useState(false);
  
  // Realtime node state with RSSI values
  const [nodes, setNodes] = useState(() =>
    initialNodesData.map(node => ({
      ...node,
      rssi: node.id === "RESCUE-HQ" ? -45 : -60 - Math.floor(Math.random() * 25),
      status: "online"
    }))
  );

  // Messaging controls
  const [selectedOrigin, setSelectedOrigin] = useState("NODE-A");
  const [selectedDestination, setSelectedDestination] = useState("RESCUE-HQ");
  const [customMsg, setCustomMsg] = useState("");
  
  // Active packet flow animation state
  const [activePacket, setActivePacket] = useState(null);
  const [currentHopIndex, setCurrentHopIndex] = useState(-1);
  const [flowedPath, setFlowedPath] = useState([]);
  const [reroutedPathInfo, setReroutedPathInfo] = useState(null);

  // Live log state
  const [logs, setLogs] = useState([
    { time: new Date().toLocaleTimeString(), type: "SYS", text: "Offline Bluetooth Mesh protocol enabled." },
    { time: new Date().toLocaleTimeString(), type: "SEC", text: "Simulated AES-256 local keys generated." },
    { time: new Date().toLocaleTimeString(), type: "BT", text: "Broadcasting on Advertising Channels 37, 38, 39." },
    { time: new Date().toLocaleTimeString(), type: "SYS", text: "Ready. Outage simulation is active." }
  ]);

  const logRef = useRef(null);

  // Fluctuate RSSI every 2.5 seconds to make the UI look live
  useEffect(() => {
    const interval = setInterval(() => {
      if (isScanning) return;
      setNodes(prevNodes =>
        prevNodes.map(node => {
          if (failedNodes.includes(node.id)) return { ...node, rssi: -120 };
          const drift = Math.floor(Math.random() * 5) - 2; // ±2 dBm drift
          let nextRssi = node.rssi + drift;
          if (nextRssi > -40) nextRssi = -40;
          if (nextRssi < -95) nextRssi = -95;
          return { ...node, rssi: nextRssi };
        })
      );
    }, 2500);

    return () => clearInterval(interval);
  }, [failedNodes, isScanning]);

  // Scroll terminal logs to bottom automatically
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [logs]);

  // Write to monospace event logger
  const writeLog = (type, text) => {
    const newLog = {
      time: new Date().toLocaleTimeString(),
      type,
      text
    };
    setLogs(prev => [...prev, newLog]);
  };

  // Signal strength utility
  const getSignalStrength = (rssi) => {
    if (rssi === -120) return { label: "OFFLINE", color: "text-rose-500", bars: 0 };
    if (rssi > -60) return { label: "EXCELLENT", color: "text-emerald-500", bars: 4 };
    if (rssi > -75) return { label: "GOOD", color: "text-emerald-400", bars: 3 };
    if (rssi > -88) return { label: "FAIR", color: "text-amber-500", bars: 2 };
    return { label: "WEAK", color: "text-rose-400", bars: 1 };
  };

  // Simulates scanning nearby Bluetooth nodes with sonar visualizer
  const handleRescan = () => {
    if (isScanning || activePacket) return;
    setIsScanning(true);
    writeLog("BT", "Broadcasting BLE high-duty scan packets...");
    
    // Clear failed state for nodes during rescanning if user wants to restore, 
    // or just dynamically change RSSI values
    setTimeout(() => {
      setNodes(prev =>
        prev.map(node => {
          if (failedNodes.includes(node.id)) return { ...node, rssi: -120 };
          const scannedRssi = -45 - Math.floor(Math.random() * 40);
          return { ...node, rssi: scannedRssi };
        })
      );
      setIsScanning(false);
      writeLog("SYS", `BLE scan complete. Found ${6 - failedNodes.length} active Bluetooth emergency nodes.`);
    }, 2000);
  };

  // Toggles single node failures (Simulate Node Failure button / click node)
  const toggleNodeFailure = (nodeId) => {
    if (nodeId === "NODE-A") {
      writeLog("ALERT", "Cannot disable Origin node NODE-A.");
      return;
    }
    if (nodeId === "RESCUE-HQ") {
      writeLog("ALERT", "Cannot disable Headquarters command node.");
      return;
    }

    const isFailed = failedNodes.includes(nodeId);
    let nextFailed;
    if (isFailed) {
      nextFailed = failedNodes.filter(id => id !== nodeId);
      setFailedNodes(nextFailed);
      writeLog("SYS", `Restored power to ${nodeId}. BLE beacon active.`);
    } else {
      nextFailed = [...failedNodes, nodeId];
      setFailedNodes(nextFailed);
      writeLog("ALERT", `${nodeId} critical battery failure. Device offline.`);
    }

    // Trigger dynamic routing recalculation report
    const route = solveMeshRoute("NODE-A", "RESCUE-HQ", nextFailed);
    if (route.length === 0) {
      writeLog("ROUTER", "CRITICAL: No multi-hop path available from NODE-A to RESCUE-HQ!");
    } else {
      writeLog("ROUTER", `Route updated. Next optimal hop chain: [${route.join(" ──► ")}]`);
    }
  };

  // Restore Mesh simulation
  const handleRestoreMesh = () => {
    setFailedNodes([]);
    writeLog("SYS", "Restoring network. Deploying rescue beacons...");
    setTimeout(() => {
      setNodes(prev =>
        prev.map(node => ({
          ...node,
          rssi: node.id === "RESCUE-HQ" ? -45 : -55 - Math.floor(Math.random() * 20)
        }))
      );
      writeLog("SYS", "All mesh devices restored. Network self-healing completed.");
    }, 600);
  };

  // Multi-hop Packet Transmission engine
  const transmitPacket = (type, payloadText) => {
    if (activePacket || isScanning) return;

    const route = solveMeshRoute(selectedOrigin, selectedDestination, failedNodes);
    
    // Check if path is available
    if (route.length === 0) {
      writeLog("ALERT", `Transmission failed. No mesh routing available from ${selectedOrigin} to ${selectedDestination}.`);
      return;
    }

    // Capture old route to check if self-healing rerouted
    const normalRoute = solveMeshRoute(selectedOrigin, selectedDestination, []);
    const isRerouted = failedNodes.some(n => normalRoute.includes(n));
    if (isRerouted) {
      const offlineIntermediaries = failedNodes.filter(n => normalRoute.includes(n));
      setReroutedPathInfo({
        old: normalRoute,
        bypassed: offlineIntermediaries,
        active: route
      });
      writeLog("ROUTER", `[SELF-HEALING] Bypassing offline nodes (${offlineIntermediaries.join(", ")})! Optimal route: [${route.join(" ──► ")}]`);
    } else {
      setReroutedPathInfo(null);
    }

    // Initialize active packet propagation
    const packet = {
      id: `#PKT-${String(Math.floor(100 + Math.random() * 900))}`,
      type,
      payload: payloadText,
      route,
      timestamp: new Date().toLocaleTimeString()
    };

    setActivePacket(packet);
    setCurrentHopIndex(0);
    setFlowedPath([route[0]]);
    writeLog("SEC", `Encrypted ${type} packet ${packet.id} with local AES key.`);
    writeLog("SYS", `Origin ${selectedOrigin} sending package via P2P relay...`);

    // Dynamic node hop intervals
    let currentHop = 0;
    const interval = setInterval(() => {
      currentHop += 1;
      if (currentHop < route.length) {
        setCurrentHopIndex(currentHop);
        setFlowedPath(route.slice(0, currentHop + 1));
        const sender = route[currentHop - 1];
        const receiver = route[currentHop];
        writeLog("BT", `Packet ${packet.id} relayed: [${sender}] ──► [${receiver}]`);
        setPacketsRelayed(p => p + 1);
      } else {
        clearInterval(interval);
        // Destination acknowledged
        writeLog("SYS", `Success! Packet ${packet.id} acknowledged by Destination [${selectedDestination}].`);
        setTimeout(() => {
          setActivePacket(null);
          setCurrentHopIndex(-1);
          setReroutedPathInfo(null);
        }, 1500);
      }
    }, 1200);
  };

  // Preset commands
  const handleSOS = () => {
    transmitPacket("SOS", "CRITICAL SOS: Injured civilians located at North Corridor. Need evacuation!");
  };

  const handleShareLocation = () => {
    const originNode = nodes.find(n => n.id === selectedOrigin);
    transmitPacket("LOCATION", `Emergency Coordinates: LAT:${originNode?.lat.toFixed(5)}° N, LNG:${originNode?.lng.toFixed(5)}° E`);
  };

  const handleBroadcast = () => {
    if (activePacket || isScanning) return;

    writeLog("BT", `Initiating Bluetooth broadcast flood from ${selectedOrigin}...`);
    // Broadcast reaches all nearby direct peers
    const activePeers = meshLinksMap[selectedOrigin].filter(n => !failedNodes.includes(n));

    if (activePeers.length === 0) {
      writeLog("ALERT", "Broadcast failed. No active nearby nodes in BLE range.");
      return;
    }

    const packet = {
      id: `#BCST-${String(Math.floor(100 + Math.random() * 900))}`,
      type: "BROADCAST",
      payload: "TACTICAL EMERGENCY: Evacuate Perimeter immediately! Outage protocol active.",
      route: [selectedOrigin, ...activePeers],
      timestamp: new Date().toLocaleTimeString()
    };

    setActivePacket(packet);
    setCurrentHopIndex(1); // Set to active peers
    setFlowedPath([selectedOrigin, ...activePeers]);

    setTimeout(() => {
      writeLog("SYS", `Broadcast flooded to BLE neighbors: [${activePeers.join(", ")}].`);
      setPacketsRelayed(p => p + activePeers.length);
      setTimeout(() => {
        setActivePacket(null);
        setCurrentHopIndex(-1);
      }, 1200);
    }, 1500);
  };

  return (
    <div className={`w-full min-h-screen font-mono p-4 ${theme === "light" ? "field-light" : "dark text-slate-100"}`}>
      {/* Header Panel */}
      <header className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between border border-cyan-500/20 bg-slate-900/40 p-4 rounded-lg backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-400">
            <Bluetooth className="animate-pulse" size={24} />
          </div>
          <div>
            <div className="text-[10px] font-black tracking-widest text-cyan-500 uppercase">ARES MESHLINK PROT</div>
            <h1 className="text-xl font-black uppercase text-white tracking-tight">Offline Disaster Bluetooth Comm</h1>
          </div>
        </div>

        {/* Theme Switcher and Indicators */}
        <div className="mt-4 md:mt-0 flex flex-wrap items-center gap-3">
          <button
            onClick={() => setTheme(t => (t === "dark" ? "light" : "dark"))}
            className="flex items-center gap-2 border border-slate-700 bg-slate-950 px-3 py-1.5 rounded text-xs font-black text-slate-300 hover:border-cyan-500 transition"
          >
            {theme === "dark" ? (
              <>
                <ToggleRight size={16} className="text-cyan-400" />
                <span>STEALTH BLACK</span>
              </>
            ) : (
              <>
                <ToggleLeft size={16} className="text-emerald-700" />
                <span>TACTICAL BEIGE</span>
              </>
            )}
          </button>

          <span className="flex items-center gap-1.5 border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 rounded text-xs font-black text-rose-400">
            <WifiOff size={14} className="animate-bounce" />
            <span>INTERNET: OFFLINE</span>
          </span>
        </div>
      </header>

      {/* Main Grid Layout */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left Column: Stats & Node List (4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          
          {/* Stats Panel */}
          <section className="ares-card border border-cyan-500/20 p-4 rounded-lg bg-slate-900/30 flex flex-col gap-3">
            <h2 className="text-xs font-black tracking-widest uppercase border-b border-slate-800 pb-2 text-cyan-400">
              Mesh Telemetry Dashboard
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-slate-950/70 p-2.5 rounded border border-slate-800">
                <div className="text-[10px] text-slate-500">SYSTEM LINKS</div>
                <div className="text-sm font-black text-rose-400 animate-pulse mt-1">OFFLINE</div>
              </div>
              <div className="bg-slate-950/70 p-2.5 rounded border border-slate-800">
                <div className="text-[10px] text-slate-500">BLE ACTIVE NODES</div>
                <div className="text-sm font-black text-emerald-400 mt-1">
                  {6 - failedNodes.length} / 6
                </div>
              </div>
              <div className="bg-slate-950/70 p-2.5 rounded border border-slate-800">
                <div className="text-[10px] text-slate-500">PACKETS RELAYED</div>
                <div className="text-sm font-black text-cyan-300 mt-1">{packetsRelayed}</div>
              </div>
              <div className="bg-slate-950/70 p-2.5 rounded border border-slate-800">
                <div className="text-[10px] text-slate-500">EST. MESH RANGE</div>
                <div className="text-sm font-black text-slate-300 mt-1">~800m</div>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 bg-slate-950 p-2 rounded border border-slate-800/80">
              <Info size={14} className="text-cyan-500 shrink-0" />
              <span>Multi-hop routing bypasses offline nodes automatically.</span>
            </div>
          </section>

          {/* Nearby Node List */}
          <section className="ares-card border border-cyan-500/20 p-4 rounded-lg bg-slate-900/30 flex-1">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
              <h2 className="text-xs font-black tracking-widest uppercase text-cyan-400">
                Nearby BLE Devices
              </h2>
              <span className="text-[10px] bg-slate-950 px-2 py-0.5 rounded border border-slate-800 text-slate-400">
                RSSI (dBm)
              </span>
            </div>
            
            <div className="flex flex-col gap-2 max-h-[380px] overflow-y-auto pr-1">
              {nodes.map(node => {
                const isFailed = failedNodes.includes(node.id);
                const sig = getSignalStrength(node.rssi);
                
                // Highlight active hop in the list
                const isCurrentHop = activePacket && activePacket.route[currentHopIndex] === node.id;
                
                return (
                  <div
                    key={node.id}
                    onClick={() => toggleNodeFailure(node.id)}
                    className={`flex items-center justify-between p-2.5 rounded border transition cursor-pointer ${
                      isFailed
                        ? "border-rose-500/20 bg-rose-500/5 opacity-60 hover:bg-rose-500/10"
                        : isCurrentHop
                        ? "border-emerald-500 bg-emerald-500/10"
                        : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <div className={`h-2 w-2 rounded-full ${isFailed ? "bg-rose-500" : "bg-emerald-500"} ${isCurrentHop ? "animate-ping" : ""}`} />
                      <div>
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          {node.label}
                          <span className="text-[9px] text-slate-500 font-normal">({node.role})</span>
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono mt-0.5">{node.mac}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className={`text-xs font-black font-mono ${sig.color}`}>
                          {isFailed ? "OFFLINE" : `${node.rssi} dBm`}
                        </div>
                        <div className="text-[9px] text-slate-500 mt-0.5 font-bold">{sig.label}</div>
                      </div>

                      {/* Connection Bars SVG */}
                      <svg width="18" height="14" className="overflow-visible">
                        {[0, 1, 2, 3].map(i => (
                          <rect
                            key={i}
                            x={i * 4.5}
                            y={14 - (i + 1) * 3.5}
                            width="3"
                            height={(i + 1) * 3.5}
                            fill={isFailed ? "#334155" : i < sig.bars ? "#10b981" : "#334155"}
                            rx="0.5"
                          />
                        ))}
                      </svg>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 text-[10px] text-slate-500 leading-tight">
              * Click on any node to simulate battery failure/disconnection state.
            </div>
          </section>
        </div>

        {/* Center/Right Columns: Map, Routing, Console, and Logs (8 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          
          {/* Topology Map and Path Visualizer */}
          <section className="ares-card border border-cyan-500/20 p-4 rounded-lg bg-slate-900/30">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
              <h2 className="text-xs font-black tracking-widest uppercase text-cyan-400">
                P2P Mesh Bluetooth Topology Map
              </h2>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
                <span className="text-[10px] font-bold text-cyan-400">LIVE BEACON BROADCAST</span>
              </div>
            </div>

            {/* SVG Visualizer Canvas */}
            <div className="relative border border-slate-800 bg-slate-950/80 rounded-lg overflow-hidden flex items-center justify-center">
              <svg viewBox="0 0 420 400" className="w-full max-h-[380px]">
                {/* Sonar sweep overlay */}
                {isScanning && (
                  <g className="radar-sweep">
                    <circle cx="200" cy="200" r="200" fill="none" />
                    <line x1="200" y1="200" x2="200" y2="0" stroke="rgba(34, 211, 238, 0.4)" strokeWidth="3" />
                    <polygon points="200,200 200,0 260,0" fill="rgba(34, 211, 238, 0.05)" />
                  </g>
                )}

                {/* Radar Grid Circles */}
                <circle cx="200" cy="200" r="70" stroke="rgba(34, 211, 238, 0.04)" strokeDasharray="3 3" fill="none" className="radar-grid" />
                <circle cx="200" cy="200" r="140" stroke="rgba(34, 211, 238, 0.04)" strokeDasharray="4 4" fill="none" className="radar-grid" />
                <circle cx="200" cy="200" r="200" stroke="rgba(34, 211, 238, 0.03)" fill="none" className="radar-grid" />

                {/* Draw Mesh Links */}
                {initialLinks.map((link, idx) => {
                  const nodeSrc = nodes.find(n => n.id === link.source);
                  const nodeDst = nodes.find(n => n.id === link.target);
                  
                  if (!nodeSrc || !nodeDst) return null;
                  
                  const isSrcFailed = failedNodes.includes(link.source);
                  const isDstFailed = failedNodes.includes(link.target);
                  const isLinkBroken = isSrcFailed || isDstFailed;

                  // Check if this link is part of the active flowing route
                  let isActiveLink = false;
                  if (activePacket) {
                    const srcIndex = activePacket.route.indexOf(link.source);
                    const dstIndex = activePacket.route.indexOf(link.target);
                    if (srcIndex !== -1 && dstIndex !== -1 && Math.abs(srcIndex - dstIndex) === 1) {
                      const lowerIndex = Math.min(srcIndex, dstIndex);
                      isActiveLink = lowerIndex <= currentHopIndex;
                    }
                  }

                  return (
                    <g key={idx}>
                      <line
                        x1={nodeSrc.x}
                        y1={nodeSrc.y}
                        x2={nodeDst.x}
                        y2={nodeDst.y}
                        stroke={isLinkBroken ? "#ef4444" : isActiveLink ? "#10b981" : "#1e293b"}
                        strokeWidth={isActiveLink ? "3" : "1.5"}
                        strokeDasharray={isLinkBroken ? "3 3" : isActiveLink ? "0" : "5 5"}
                        className="transition-all duration-300"
                      />
                      {/* Distance tags on lines */}
                      <text
                        x={(nodeSrc.x + nodeDst.x) / 2}
                        y={(nodeSrc.y + nodeDst.y) / 2 - 4}
                        fill={isLinkBroken ? "#ef4444" : "#475569"}
                        fontSize="8"
                        textAnchor="middle"
                        className="font-mono font-bold"
                      >
                        {link.distance}
                      </text>
                    </g>
                  );
                })}

                {/* Packet hopping particle */}
                {activePacket && currentHopIndex >= 0 && currentHopIndex < activePacket.route.length - 1 && (
                  (() => {
                    const fromNode = nodes.find(n => n.id === activePacket.route[currentHopIndex]);
                    const toNode = nodes.find(n => n.id === activePacket.route[currentHopIndex + 1]);
                    if (!fromNode || !toNode) return null;

                    return (
                      <motion.circle
                        key={`${activePacket.id}-hop-${currentHopIndex}`}
                        cx={fromNode.x}
                        cy={fromNode.y}
                        r={6}
                        fill={activePacket.type === "SOS" ? "#f43f5e" : activePacket.type === "LOCATION" ? "#10b981" : "#06b6d4"}
                        animate={{
                          cx: toNode.x,
                          cy: toNode.y
                        }}
                        transition={{
                          duration: 1.0,
                          ease: "easeInOut",
                          repeat: activePacket.type === "BROADCAST" ? Infinity : 0
                        }}
                        style={{ filter: "drop-shadow(0 0 8px currentColor)" }}
                      />
                    );
                  })()
                )}

                {/* Draw Node Circles */}
                {nodes.map(node => {
                  const isFailed = failedNodes.includes(node.id);
                  const isSelected = selectedOrigin === node.id || selectedDestination === node.id;
                  
                  // Check if node is active in the routing hop
                  const isActiveHop = activePacket && activePacket.route.includes(node.id);
                  const isHopingNode = activePacket && activePacket.route[currentHopIndex] === node.id;

                  return (
                    <g
                      key={node.id}
                      className="cursor-pointer"
                      onClick={() => toggleNodeFailure(node.id)}
                    >
                      {/* Glow indicator behind node */}
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={isHopingNode ? 18 : 13}
                        fill="none"
                        stroke={isFailed ? "#f43f5e" : isHopingNode ? "#10b981" : isSelected ? "#06b6d4" : "none"}
                        strokeWidth="2"
                        className={`transition-all duration-300 ${isHopingNode ? "animate-ping opacity-75" : "opacity-30"}`}
                      />
                      {/* Solid Center Node Circle */}
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r="10"
                        fill={isFailed ? "#1e293b" : isHopingNode ? "#10b981" : node.id === "RESCUE-HQ" ? "#8b5cf6" : "#0f172a"}
                        stroke={isFailed ? "#ef4444" : isSelected ? "#06b6d4" : "#475569"}
                        strokeWidth="2"
                        className="transition-all duration-300"
                      />
                      {/* Mini bluetooth icon indicator */}
                      {!isFailed && (
                        <circle
                          cx={node.x + 6}
                          cy={node.y - 6}
                          r="3"
                          fill="#10b981"
                        />
                      )}
                      
                      {/* Node Labels */}
                      <text
                        x={node.x}
                        y={node.y + 22}
                        fill={isFailed ? "#ef4444" : isSelected ? "#06b6d4" : "#94a3b8"}
                        fontSize="9"
                        fontWeight="black"
                        textAnchor="middle"
                        className="font-mono tracking-tight"
                      >
                        {node.label}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Sonar sweep overlay text */}
              {isScanning && (
                <div className="absolute inset-0 bg-cyan-950/20 backdrop-blur-[1px] flex flex-col items-center justify-center pointer-events-none">
                  <div className="flex items-center gap-2 text-cyan-400 font-black animate-pulse">
                    <RefreshCw className="animate-spin" size={20} />
                    <span className="tracking-widest">SCANNING FOR P2P BEACONS...</span>
                  </div>
                </div>
              )}
            </div>

            {/* Path Routing Visualizer */}
            <div className="mt-4 bg-slate-950 p-3 rounded border border-slate-800">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                Routing Path Hop Visualizer
              </div>
              
              {activePacket ? (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activePacket.route.map((nodeId, idx) => {
                      const isCompleted = idx < currentHopIndex;
                      const isActive = idx === currentHopIndex;
                      return (
                        <React.Fragment key={nodeId}>
                          <span
                            className={`px-2 py-1 rounded text-xs font-black transition-all ${
                              isActive
                                ? "bg-emerald-500/20 border border-emerald-400 text-emerald-300 animate-pulse"
                                : isCompleted
                                ? "bg-emerald-950/50 border border-emerald-800 text-emerald-500 line-through"
                                : "bg-slate-900 border border-slate-800 text-slate-400"
                            }`}
                          >
                            {nodeId}
                          </span>
                          {idx < activePacket.route.length - 1 && (
                            <span className="text-[10px] text-slate-600">──►</span>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                  {reroutedPathInfo && (
                    <div className="text-[10px] text-amber-500 font-semibold flex items-center gap-1 mt-1">
                      <AlertTriangle size={12} />
                      <span>
                        Self-Healing Bypass: Recalculated route around offline [{reroutedPathInfo.bypassed.join(", ")}]
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-xs text-slate-500 font-semibold italic">
                  Transmit a packet below to trigger live routing path animations.
                </div>
              )}
            </div>
          </section>

          {/* Action Simulation Console */}
          <section className="grid gap-4 md:grid-cols-2">
            
            {/* Control Form */}
            <div className="ares-card border border-cyan-500/20 p-4 rounded-lg bg-slate-900/30 flex flex-col gap-3">
              <h2 className="text-xs font-black tracking-widest uppercase border-b border-slate-800 pb-2 text-cyan-400">
                P2P Messaging Console
              </h2>
              
              <div className="grid grid-cols-2 gap-2">
                <label className="mesh-field">
                  <span>Origin Device</span>
                  <select
                    value={selectedOrigin}
                    onChange={e => setSelectedOrigin(e.target.value)}
                    disabled={!!activePacket}
                  >
                    {nodes.filter(n => n.id !== "RESCUE-HQ" && !failedNodes.includes(n.id)).map(n => (
                      <option key={n.id} value={n.id}>{n.label}</option>
                    ))}
                  </select>
                </label>

                <label className="mesh-field">
                  <span>Destination Node</span>
                  <select
                    value={selectedDestination}
                    onChange={e => setSelectedDestination(e.target.value)}
                    disabled={!!activePacket}
                  >
                    <option value="RESCUE-HQ">RESCUE-HQ</option>
                    {nodes.filter(n => n.id !== selectedOrigin && n.id !== "RESCUE-HQ" && !failedNodes.includes(n.id)).map(n => (
                      <option key={n.id} value={n.id}>{n.label}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="mesh-field">
                <span>Payload Data Message</span>
                <textarea
                  placeholder="Enter secure message text to relay offline..."
                  value={customMsg}
                  onChange={e => setCustomMsg(e.target.value)}
                  disabled={!!activePacket}
                  className="text-xs h-[80px]"
                />
              </label>

              <button
                onClick={() => transmitPacket("MSG", customMsg.trim() || "Emergency mesh status nominal.")}
                disabled={!!activePacket || isScanning}
                className="flex items-center justify-center gap-2 py-2 rounded bg-cyan-500/20 border border-cyan-400 hover:bg-cyan-500/30 transition text-xs font-black text-cyan-300 tracking-wider disabled:opacity-40 uppercase"
              >
                <Send size={14} />
                <span>Transmit Secure Packet</span>
              </button>
            </div>

            {/* Quick Presets / Simulation Triggers */}
            <div className="ares-card border border-cyan-500/20 p-4 rounded-lg bg-slate-900/30 flex flex-col gap-3">
              <h2 className="text-xs font-black tracking-widest uppercase border-b border-slate-800 pb-2 text-cyan-400">
                Disaster Event Presets
              </h2>
              
              <div className="grid grid-cols-2 gap-2 flex-1">
                <button
                  onClick={handleSOS}
                  disabled={!!activePacket || isScanning}
                  className="flex flex-col items-center justify-center gap-1.5 p-2 rounded border border-rose-500/30 bg-rose-950/20 hover:bg-rose-950/30 text-rose-300 font-bold transition disabled:opacity-40"
                >
                  <Siren size={18} className="text-rose-400" />
                  <span className="text-[10px] tracking-widest uppercase">SOS Packet</span>
                </button>

                <button
                  onClick={handleShareLocation}
                  disabled={!!activePacket || isScanning}
                  className="flex flex-col items-center justify-center gap-1.5 p-2 rounded border border-emerald-500/30 bg-emerald-950/20 hover:bg-emerald-950/30 text-emerald-300 font-bold transition disabled:opacity-40"
                >
                  <MapPin size={18} className="text-emerald-400" />
                  <span className="text-[10px] tracking-widest uppercase">Share Location</span>
                </button>

                <button
                  onClick={handleBroadcast}
                  disabled={!!activePacket || isScanning}
                  className="flex flex-col items-center justify-center gap-1.5 p-2 rounded border border-cyan-500/30 bg-cyan-950/20 hover:bg-cyan-950/30 text-cyan-300 font-bold transition disabled:opacity-40"
                >
                  <Radio size={18} className="text-cyan-400" />
                  <span className="text-[10px] tracking-widest uppercase">Broadcast</span>
                </button>

                <button
                  onClick={handleRescan}
                  disabled={!!activePacket || isScanning}
                  className="flex flex-col items-center justify-center gap-1.5 p-2 rounded border border-slate-700 bg-slate-900/50 hover:bg-slate-900/80 text-slate-300 font-bold transition disabled:opacity-40"
                >
                  <RefreshCw size={18} className="text-slate-400" />
                  <span className="text-[10px] tracking-widest uppercase">Rescan Nodes</span>
                </button>
              </div>

              <button
                onClick={handleRestoreMesh}
                className="w-full flex items-center justify-center gap-2 py-2 rounded bg-slate-950 border border-slate-800 hover:border-emerald-500 text-xs font-black text-slate-400 hover:text-emerald-300 transition"
              >
                <Activity size={14} className="text-emerald-500" />
                <span>RESTORE ALL MESH NODES (Heal Network)</span>
              </button>
            </div>
          </section>

          {/* Realtime Terminal event log console */}
          <section className="ares-card border border-cyan-500/20 p-4 rounded-lg bg-slate-900/30">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
              <h2 className="text-xs font-black tracking-widest uppercase text-cyan-400">
                P2P Terminal Live Event Log
              </h2>
              <span className="text-[9px] bg-slate-950 px-2 py-0.5 rounded border border-slate-800 text-slate-500 font-bold">
                ENCRYPTED TELEMETRY CH 37
              </span>
            </div>

            <div
              ref={logRef}
              className="tactical-console h-44 bg-slate-950 border border-slate-800 p-3 rounded font-mono text-xs overflow-y-auto space-y-1.5 leading-relaxed"
            >
              {logs.map((log, idx) => {
                let tagColor = "text-cyan-400";
                if (log.type === "ALERT") tagColor = "text-rose-500 font-bold";
                if (log.type === "BT") tagColor = "text-emerald-400";
                if (log.type === "SEC") tagColor = "text-purple-400";
                if (log.type === "ROUTER") tagColor = "text-amber-500";

                return (
                  <div key={idx} className="flex gap-2">
                    <span className="text-slate-600 shrink-0">[{log.time}]</span>
                    <span className={`${tagColor} shrink-0`}>[{log.type}]</span>
                    <span className="text-slate-300">{log.text}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
