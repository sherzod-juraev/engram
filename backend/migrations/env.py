import asyncio
from logging.config import fileConfig

from alembic import context
from sqlalchemy.engine import Connection

from engram.core.config import get_database_settings
from engram.core.database import Base, create_engine

# The models of all the features are imported in this one module, so that Base.metadata knows
# their tables. A new feature is added there, and this file stays the same.
from engram.features import models as feature_models  # noqa: F401

config = context.config

# Set up the logging from alembic.ini.
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# The tables that `autogenerate` compares with the database.
target_metadata = Base.metadata


def do_run_migrations(connection: Connection) -> None:
    context.configure(connection=connection, target_metadata=target_metadata)

    with context.begin_transaction():
        context.run_migrations()


async def run_async_migrations() -> None:
    engine = create_engine(get_database_settings())
    try:
        async with engine.connect() as connection:
            await connection.run_sync(do_run_migrations)
    finally:
        await engine.dispose()


if context.is_offline_mode():
    raise RuntimeError("The offline mode (--sql) is not supported. Run the command without it.")

asyncio.run(run_async_migrations())
