from sqlmodel import SQLModel, Session, create_engine
from . import config

# SQLite needs one special setting; other databases (PostgreSQL) don't
connect_args = {"check_same_thread": False} if config.DATABASE_URL.startswith("sqlite") else {}

# The "engine" = the connection to the database
engine = create_engine(config.DATABASE_URL, connect_args=connect_args)


def create_db_and_tables():
    """Create all tables (only those that don't exist yet)."""
    SQLModel.metadata.create_all(engine)


def get_session():
    """Give each API request its own database session, and close it afterwards."""
    with Session(engine) as session:
        yield session