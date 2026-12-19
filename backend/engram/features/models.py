# Import the model module of every feature here, so that Base.metadata knows its tables. A model
# that is not imported is invisible to `autogenerate`, which would then propose to drop its table.
# The name of each import is `<feature>_models`, and a test checks that no feature is missing.
from engram.features.users import models as users_models  # noqa: F401
