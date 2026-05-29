from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, List


@dataclass(frozen=True)
class MeshEvent:
    delivery_rate: float
    route_stability: float
    relay_throughput: float
    packet_loss: float
    network_load: float
    node: str
    event_type: str = "packet"


def clamp(value: float, low: int = 0, high: int = 100) -> int:
    return max(low, min(high, round(value)))


def analyze_event(event: MeshEvent) -> Dict[str, Any]:
    severity = "NORMAL"
    incident = "Mesh communication stable"
    recommendation = "Keep decentralized mesh route active and mirror priority packets"
    tags: List[str] = ["mesh"]

    risk = (
        (100 - event.delivery_rate) * 0.38
        + (100 - event.route_stability) * 0.32
        + event.packet_loss * 2.1
        + event.network_load * 0.28
    )

    if event.event_type == "sos":
        severity = "CRITICAL"
        incident = "SOS Mesh Packet Received"
        recommendation = "Prioritize SOS packet relay and notify rescue dashboard"
        tags.append("sos")
        risk = max(risk, 92)
    elif event.event_type == "broadcast":
        severity = "WARNING"
        incident = "Emergency Broadcast Initiated"
        recommendation = "Mirror emergency broadcast across all verified active nodes"
        tags.append("broadcast")
        risk = max(risk, 64)
    elif event.event_type == "location":
        severity = "WARNING"
        incident = "Location Packet Shared"
        recommendation = "Confirm location packet delivery to RESCUE-HQ"
        tags.append("location")
        risk = max(risk, 58)
    elif event.event_type == "outage":
        severity = "CRITICAL"
        incident = "Internet Outage Detected"
        recommendation = "Switch to offline peer-to-peer relay mode"
        tags.append("offline")
        risk = max(risk, 79)
    elif event.event_type == "node_failure":
        severity = "WARNING"
        incident = "Node Failure Detected"
        recommendation = "Recalculate route through verified alternate peers"
        tags.append("self-healing")
        risk = max(risk, 74)
    elif event.packet_loss >= 8:
        severity = "WARNING"
        incident = "Packet Loss Detected"
        recommendation = "Increase relay redundancy and recalculate route"
        tags.append("packet-loss")
        risk = max(risk, 66)
    elif event.network_load >= 82:
        severity = "WARNING"
        incident = "Relay Congestion Detected"
        recommendation = "Spread packet relay across available verified nodes"
        tags.append("relay-congestion")
        risk = max(risk, 62)

    return {
        "severity": severity,
        "incident": incident,
        "risk": clamp(risk),
        "recommendation": recommendation,
        "tags": sorted(set(tags)),
        "node": event.node,
        "input": {
            "delivery_rate": event.delivery_rate,
            "route_stability": event.route_stability,
            "relay_throughput": event.relay_throughput,
            "packet_loss": event.packet_loss,
            "network_load": event.network_load,
        },
    }


def event_from_payload(payload: Dict[str, Any]) -> MeshEvent:
    return MeshEvent(
        delivery_rate=float(payload.get("delivery_rate", 98)),
        route_stability=float(payload.get("route_stability", 97)),
        relay_throughput=float(payload.get("relay_throughput", 214)),
        packet_loss=float(payload.get("packet_loss", 1)),
        network_load=float(payload.get("network_load", 44)),
        node=str(payload.get("node", "NODE-A")),
        event_type=str(payload.get("event_type", "packet")),
    )
