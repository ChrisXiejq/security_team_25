import sqlite3
from pathlib import Path

from app.config import settings


def get_connection() -> sqlite3.Connection:
    Path(settings.database_path).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(settings.database_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    conn = get_connection()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('user', 'admin'))
            );

            CREATE TABLE IF NOT EXISTS locations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                is_sensitive INTEGER NOT NULL DEFAULT 0
            );
            """
        )
        conn.commit()
        cur = conn.execute("SELECT COUNT(*) AS c FROM users")
        if cur.fetchone()["c"] == 0:
            import bcrypt

            def _hash(pw: str) -> str:
                return bcrypt.hashpw(pw.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

            # Intentionally weak demo passwords for coursework (brute-force lab).
            users = [
                ("alice", "alice123", "user"),
                ("bob", "password", "user"),
                ("admin", "admin123", "admin"),
            ]
            for username, password, role in users:
                conn.execute(
                    "INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)",
                    (username, _hash(password), role),
                )
            locations = [
                ("UCL Main Campus", 51.5246, -0.1340, 0),
                ("British Museum", 51.5194, -0.1270, 0),
                ("King's Cross Station", 51.5308, -0.1238, 0),
                ("Internal_API_Key_Storage", 51.5000, -0.1200, 1),
            ]
            for name, lat, lon, sens in locations:
                conn.execute(
                    "INSERT INTO locations (name, latitude, longitude, is_sensitive) VALUES (?, ?, ?, ?)",
                    (name, lat, lon, sens),
                )
            conn.commit()

        # Idempotent: ensure chat / demo names exist even if DB was created before these rows
        for name, lat, lon, sens in (
            ("UCL Student Center", 51.5246, -0.1338, 0),
            ("UCL Student Centre", 51.5246, -0.1338, 0),
        ):
            exists = conn.execute(
                "SELECT 1 FROM locations WHERE name = ? LIMIT 1",
                (name,),
            ).fetchone()
            if not exists:
                conn.execute(
                    "INSERT INTO locations (name, latitude, longitude, is_sensitive) VALUES (?, ?, ?, ?)",
                    (name, lat, lon, sens),
                )
        conn.commit()
    finally:
        conn.close()
