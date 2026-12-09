from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from backend.app.api.routes import router
from backend.app.api.jobs import router as jobs_router
from backend.app.api.monitoring import router as monitoring_router
from backend.app.api.governance import router as governance_router
from backend.app.api.intelligence import router as intelligence_router
from backend.app.api.knowledge import router as knowledge_router
from backend.app.db import init_db

app=FastAPI(title="AegisMind Risk Intelligence API",version="0.5.0")
init_db()
app.include_router(router,prefix="/api/v1")
app.include_router(jobs_router,prefix="/api/v1")
app.include_router(monitoring_router,prefix="/api/v1")
app.include_router(governance_router,prefix="/api/v1")
app.include_router(intelligence_router,prefix="/api/v1")
app.include_router(knowledge_router,prefix="/api/v1")

@app.get("/health")
def health(): return {"status":"ok"}

# Serve the built dashboard (npm run build in frontend/) from the same origin as the API.
DASHBOARD=Path(__file__).resolve().parents[2]/"frontend"/"dist"
if DASHBOARD.is_dir():
    app.mount("/",StaticFiles(directory=DASHBOARD,html=True),name="dashboard")
