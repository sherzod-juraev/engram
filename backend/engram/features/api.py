"""Collect the routers of all features in one router.

``main.py`` includes only ``api_router``, so adding a feature changes this module and not
``main.py``. The name of each import is ``<feature>_router``, and a test checks that no feature is
missing.
"""

from __future__ import annotations

from fastapi import APIRouter

from engram.features.admin.router import router as admin_router
from engram.features.cards.router import router as cards_router
from engram.features.decks.router import router as decks_router
from engram.features.legal.router import router as legal_router
from engram.features.reviews.router import router as reviews_router
from engram.features.settings.router import router as settings_router
from engram.features.summary.router import router as summary_router
from engram.features.users.router import router as users_router

api_router = APIRouter()
api_router.include_router(admin_router)
api_router.include_router(cards_router)
api_router.include_router(decks_router)
api_router.include_router(legal_router)
api_router.include_router(reviews_router)
api_router.include_router(settings_router)
api_router.include_router(summary_router)
api_router.include_router(users_router)
