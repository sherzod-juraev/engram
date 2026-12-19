import asyncio
from logging.config import fileConfig

from alembic import context
from sqlalchemy.engine import Connection

from engram.core.config import get_database_settings
from engram.core.database import Base, create_engine

config = context.config

# Set up the logging from alembic.ini.
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Import the model module of every feature here, so that Base.metadata knows its tables. A model
# that is not imported is invisible to `autogenerate`, which would then propose to drop its table.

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
