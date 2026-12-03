import os
import ssl
from typing import Generator, Tuple, Dict, Any
from urllib.parse import urlparse, parse_qs, urlencode, urlunparse
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from app.core.config import settings


def _prepare_engine_url_and_args(raw_url: str) -> Tuple[str, Dict[str, Any]]:
    """
    Normalizes MySQL URLs for PyMySQL and extracts SSL parameters when connecting
    to managed Cloud MySQL providers (e.g., Aiven, TiDB Cloud, Railway).
    Leaves local MySQL connections completely untouched.
    """
    parsed = urlparse(raw_url)
    query_params = parse_qs(parsed.query, keep_blank_values=True)
    needs_ssl = False

    # Strip PyMySQL-incompatible SSL query args and convert them to connect_args
    for ssl_key in ("ssl-mode", "ssl_mode", "sslmode", "ssl"):
        if ssl_key in query_params:
            vals = [v.lower() for v in query_params.pop(ssl_key)]
            if any(v in ("required", "verify_ca", "verify_identity", "true", "1") for v in vals):
                needs_ssl = True

    host = (parsed.hostname or "").lower()
    if any(cloud_host in host for cloud_host in ("aivencloud.com", "tidbcloud.com", "psdb.cloud", "rds.amazonaws.com")):
        needs_ssl = True
    if os.getenv("MYSQL_SSL", "").lower() in ("true", "1", "yes"):
        needs_ssl = True

    clean_query = urlencode(query_params, doseq=True)
    clean_url = urlunparse(parsed._replace(query=clean_query))

    connect_args: Dict[str, Any] = {}
    if needs_ssl:
        ctx = ssl.create_default_context()
        # Allow managed MySQL cloud providers using custom/self-signed CAs without needing local .pem files
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
        connect_args["ssl"] = ctx

    return clean_url, connect_args


_engine_url, _connect_args = _prepare_engine_url_and_args(settings.DATABASE_URL)

# MySQL SQLAlchemy Engine with connection pool tuning for production robustness
engine = create_engine(
    _engine_url,
    connect_args=_connect_args,
    pool_pre_ping=True,       # Test connections on checkout to avoid stale MySQL connections
    pool_recycle=3600,        # Recycle connections every hour (prevents MySQL "server has gone away")
    pool_size=10,             # Base number of pooled connections
    max_overflow=20,          # Maximum overflow connections during traffic bursts
    echo=settings.DEBUG,      # SQL logging enabled in development mode
)

# Session factory
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
    expire_on_commit=False,
)


def get_db() -> Generator[Session, None, None]:
    """
    FastAPI dependency that yields a database session and safely closes it
    upon request completion.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
