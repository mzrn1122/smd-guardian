from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuration loaded from .env (see .env.example)."""

    # Supabase (service-role key — server-side only, bypasses RLS).
    supabase_url: str
    supabase_service_role_key: str

    # HiveMQ Cloud (MQTT over TLS).
    mqtt_host: str
    mqtt_port: int = 8883
    mqtt_user: str
    mqtt_password: str

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",  # tolerate leftover/extra env vars (old keys, host-injected)
    )


settings = Settings()  # type: ignore[call-arg]
