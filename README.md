# ARES MeshLink

Software-only decentralized offline emergency communication simulator.

ARES MeshLink demonstrates virtual rescue nodes exchanging encrypted packets through a peer-to-peer mesh with multi-hop relay, self-healing reroute, internet outage mode, location sharing, and emergency broadcast delivery.

## Backend

The frontend runs fully locally without a backend. The optional FastAPI service can be used for local mesh event experiments.

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload
```

On Windows, you can also run:

```powershell
powershell -ExecutionPolicy Bypass -File backend\run_backend.ps1
```

API runs at `http://127.0.0.1:8000`.

Routes:

- `POST /mesh-event`
- `GET /incidents`
- `POST /ai-analysis`
- `GET /postmortem`
- `WS /ws`

## Frontend

```powershell
cd frontend
npm install
npm run dev
```

On Windows, you can also run:

```powershell
powershell -ExecutionPolicy Bypass -File frontend\run_frontend.ps1
```

Dashboard runs at `http://127.0.0.1:5173`.

## Demo Path

1. Start the React frontend.
2. Click `Run Full Mesh Demo`.
3. Watch ARES create an SOS packet, route it through multiple virtual nodes, disable `NODE-B`, recalculate the route, continue while internet is unavailable, share live coordinates, and broadcast to active nodes.

The app uses simulated data only and has no external API dependency.
