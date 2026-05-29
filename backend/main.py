from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List
from uuid import uuid4

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from ai_engine import analyze_event, event_from_payload


app = FastAPI(title="ARES MeshLink Simulation API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class MeshPayload(BaseModel):
    delivery_rate: float = Field(default=98, ge=0, le=100)
    route_stability: float = Field(default=97, ge=0, le=100)
    relay_throughput: float = Field(default=214, ge=0, le=1000)
    packet_loss: float = Field(default=1, ge=0, le=100)
    network_load: float = Field(default=44, ge=0, le=100)
    node: str = "NODE-A"
    event_type: str = "packet"


SIMULATIONS: Dict[str, Dict[str, Any]] = {
    "normal": {
        "delivery_rate": 98,
        "route_stability": 97,
        "relay_throughput": 214,
        "packet_loss": 1,
        "network_load": 44,
        "node": "NODE-A",
        "event_type": "packet",
    },
    "sos": {
        "delivery_rate": 96,
        "route_stability": 94,
        "relay_throughput": 232,
        "packet_loss": 2,
        "network_load": 67,
        "node": "NODE-A",
        "event_type": "sos",
    },
    "location": {
        "delivery_rate": 98,
        "route_stability": 96,
        "relay_throughput": 218,
        "packet_loss": 1,
        "network_load": 52,
        "node": "NODE-A",
        "event_type": "location",
    },
    "broadcast": {
        "delivery_rate": 97,
        "route_stability": 95,
        "relay_throughput": 246,
        "packet_loss": 2,
        "network_load": 74,
        "node": "NODE-A",
        "event_type": "broadcast",
    },
    "outage": {
        "delivery_rate": 94,
        "route_stability": 93,
        "relay_throughput": 226,
        "packet_loss": 3,
        "network_load": 71,
        "node": "RELAY-01",
        "event_type": "outage",
    },
    "node_failure": {
        "delivery_rate": 91,
        "route_stability": 88,
        "relay_throughput": 188,
        "packet_loss": 5,
        "network_load": 76,
        "node": "NODE-B",
        "event_type": "node_failure",
    },
    "reset": {
        "delivery_rate": 99,
        "route_stability": 98,
        "relay_throughput": 220,
        "packet_loss": 0,
        "network_load": 38,
        "node": "AI-CORE",
        "event_type": "packet",
    },
}


class ConnectionManager:
    def __init__(self) -> None:
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> bool:
        try:
            await websocket.accept()
        except (WebSocketDisconnect, RuntimeError, Exception):
            self.disconnect(websocket)
            return False

        if websocket not in self.active_connections:
            self.active_connections.append(websocket)
        return True

    def disconnect(self, websocket: WebSocket) -> None:
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def send_json(self, websocket: WebSocket, message: Dict[str, Any]) -> bool:
        try:
            await websocket.send_json(message)
            return True
        except (WebSocketDisconnect, RuntimeError, Exception):
            self.disconnect(websocket)
            return False

    async def broadcast(self, message: Dict[str, Any]) -> None:
        stale_connections: List[WebSocket] = []
        for connection in list(self.active_connections):
            try:
                await connection.send_json(message)
            except (WebSocketDisconnect, RuntimeError, Exception):
                stale_connections.append(connection)

        for connection in stale_connections:
            self.disconnect(connection)


manager = ConnectionManager()
incidents: List[Dict[str, Any]] = []


def create_incident(payload: Dict[str, Any]) -> Dict[str, Any]:
    analysis = analyze_event(event_from_payload(payload))
    incident = {
        "id": str(uuid4()),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "event_type": payload.get("event_type", "packet"),
        **analysis,
    }
    incidents.insert(0, incident)
    del incidents[50:]
    return incident


@app.get("/")
def read_root() -> Dict[str, str]:
    return {"service": "ARES MeshLink API", "mode": "local simulation"}


@app.post("/mesh-event")
async def mesh_event(payload: MeshPayload) -> Dict[str, Any]:
    incident = create_incident(payload.model_dump())
    await manager.broadcast({"type": "incident", "payload": incident})
    return incident


@app.post("/simulate/{scenario}")
async def simulate_scenario(scenario: str) -> Dict[str, Any]:
    payload = SIMULATIONS.get(scenario, SIMULATIONS["normal"])
    incident = create_incident(payload)
    await manager.broadcast({"type": "incident", "payload": incident})
    return incident


@app.post("/reset")
async def reset_system() -> Dict[str, Any]:
    incidents.clear()
    incident = create_incident(SIMULATIONS["reset"])
    await manager.broadcast({"type": "reset", "payload": incident})
    return incident


@app.get("/incidents")
def get_incidents() -> List[Dict[str, Any]]:
    return incidents


@app.post("/ai-analysis")
def ai_analysis(payload: MeshPayload) -> Dict[str, Any]:
    return analyze_event(event_from_payload(payload.model_dump()))


@app.get("/postmortem")
def postmortem() -> Dict[str, Any]:
    critical_count = sum(1 for incident in incidents if incident["severity"] == "CRITICAL")
    warning_count = sum(1 for incident in incidents if incident["severity"] == "WARNING")
    highest_risk = max((incident["risk"] for incident in incidents), default=0)

    return {
        "title": "ARES MeshLink Simulation Postmortem",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "total_incidents": len(incidents),
        "critical_count": critical_count,
        "warning_count": warning_count,
        "highest_risk": highest_risk,
        "latest_recommendation": incidents[0]["recommendation"] if incidents else "No incidents recorded",
        "timeline": incidents,
    }


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket) -> None:
    connected = await manager.connect(websocket)
    if not connected:
        return

    snapshot_sent = await manager.send_json(websocket, {"type": "snapshot", "payload": incidents})
    if not snapshot_sent:
        return

    try:
        while True:
            payload = await websocket.receive_json()
            incident = create_incident(payload)
            await manager.broadcast({"type": "incident", "payload": incident})
    except (WebSocketDisconnect, RuntimeError):
        manager.disconnect(websocket)
    except Exception:
        manager.disconnect(websocket)
