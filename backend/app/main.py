from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import init_db
from app.middleware.traffic import TrafficDefenseMiddleware
from app.routers import admin_traffic, auth, chat, locations, navigation, stress

app = FastAPI(title="Security Team 25 Navigation Demo", version="0.1.0")

# Inner: traffic metrics + rate limit. Outer: CORS (so 429 and errors still get CORS headers in browser).
app.add_middleware(TrafficDefenseMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(admin_traffic.router)
app.include_router(auth.router)
app.include_router(locations.router)
app.include_router(navigation.router)
app.include_router(chat.router)
app.include_router(stress.router)


@app.on_event("startup")
def on_startup():
    init_db()


@app.get("/api/health")
def health():
    return {"status": "ok"}
