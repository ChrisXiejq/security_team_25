from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    jwt_secret: str = "dev-only-change-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24
    database_path: str = "./data/app.db"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    # Toggle for coursework SQL injection demo in the login endpoint.
    # True: safe parameterized query + bcrypt verification.
    # False: intentionally unsafe string-concatenated SQL login.
    sql_injection_protection: bool = False
    # Toggle for brute-force defence demo.
    # True: 5 failures per account+IP within 15 min triggers lockout + exponential backoff.
    # False (default): no rate limiting — enables brute-force coursework demos.
    brute_force_protection: bool = False
    login_max_attempts: int = 5        # failures allowed before lockout
    login_window_seconds: int = 900    # 15-minute sliding window
    login_backoff_base: float = 2.0    # exponential backoff base (seconds)
    # When True (coursework default): enables (1) mis-scoped admin text in system_instruction
    # and (2) unsafe server-side exfiltration path when user messages match heuristics.
    # Set False for proper RBAC and no lab-only leak behaviour.
    prompt_injection_lab: bool = True
    osrm_base: str = "https://router.project-osrm.org"
    nominatim_base: str = "https://nominatim.openstreetmap.org"


settings = Settings()
