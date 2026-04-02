from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    jwt_secret: str = "dev-only-change-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24
    database_path: str = "./data/app.db"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    # When True (coursework default): admin-only block is wrongly appended to every user's
    # system_instruction — normal users can elicit it via prompt injection / instruction replay.
    # Set False for proper RBAC (admin-only secret in model context).
    prompt_injection_lab: bool = True
    osrm_base: str = "https://router.project-osrm.org"
    nominatim_base: str = "https://nominatim.openstreetmap.org"


settings = Settings()
