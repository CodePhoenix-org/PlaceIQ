"""
db.py — SQLAlchemy engine & session factory

WHY SQLAlchemy instead of Supabase client for data?
→ Supabase's Python client is great for auth, but for data tables we want
  full ORM power: typed models, relationships, joins, transactions, and
  eventually Alembic migrations.  So we connect directly to the Postgres
  database that Supabase provisions.
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase

from app.config import settings

# ── Engine ────────────────────────────────────────────────
# pool_pre_ping=True makes SQLAlchemy test the connection before using it,
# which prevents errors from stale/closed connections.
_is_sqlite = settings.DATABASE_URL.startswith("sqlite")
_engine_kwargs = (
    {}
    if _is_sqlite
    else {"pool_size": 10, "max_overflow": 20, "pool_recycle": 300}
)

engine = create_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True,
    echo=False,  # set to True to see raw SQL in logs during development
    **_engine_kwargs,
)

# ── Session factory ───────────────────────────────────────
# Each request gets its own Session (via the get_db dependency below).
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


# ── Base class for ORM models ────────────────────────────
class Base(DeclarativeBase):
    """All ORM models inherit from this.  SQLAlchemy 2.0 style."""
    pass


# ── Dependency for FastAPI routes ─────────────────────────
def get_db():
    """
    Yields a database session for the duration of a single request.
    The `finally` block ensures the session is always closed, even if
    the route handler raises an exception.

    Usage in a route:
        @router.get("/things")
        def list_things(db: Session = Depends(get_db)):
            ...
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
