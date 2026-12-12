"""Opt-in ASGI entrypoint: python -m uvicorn scripts.demo_backend:app --reload."""
import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from scripts.refresh_demo_data import guard, refresh, run

guard()
from app.main import app

logger = logging.getLogger('uvicorn.error')
original_lifespan = app.router.lifespan_context


@asynccontextmanager
async def demo_lifespan(application):
    # First refresh before serving requests or starting queue timers.
    result = await refresh()
    logger.info('Initial demo refresh: %s', result)
    async with original_lifespan(application):
        task = asyncio.create_task(run())
        try:
            yield
        finally:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task


app.router.lifespan_context = demo_lifespan
