"""Import the model module of every feature, so that ``Base.metadata`` knows all tables.

``migrations/env.py`` imports this module and no other model module. A model that is not imported
here is invisible to ``alembic revision --autogenerate``, which would then propose to drop its
table. The name of each import is ``<feature>_models``, and a test checks that no feature is
missing.
"""

from engram.features.cards import models as cards_models  # noqa: F401
from engram.features.decks import models as decks_models  # noqa: F401
from engram.features.reviews import models as reviews_models  # noqa: F401
from engram.features.settings import models as settings_models  # noqa: F401
from engram.features.users import models as users_models  # noqa: F401
