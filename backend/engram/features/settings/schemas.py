"""Define the request and response bodies of the settings feature."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict

# The values that the API accepts. The check constraints of the table hold the same lists.
Theme = Literal["system", "light", "dark"]
Accent = Literal["indigo", "green", "rose", "amber"]
Animations = Literal["system", "off"]


class SettingsRead(BaseModel):
    """The settings of a user, always complete.

    Attributes
    ----------
    theme : Theme
        Light, dark or the choice of the operating system.
    accent : Accent
        The color of buttons and links.
    animations : Animations
        ``system`` follows the reduced motion setting of the device; ``off`` turns them off.
    """

    model_config = ConfigDict(frozen=True)

    theme: Theme
    accent: Accent
    animations: Animations


class SettingsUpdate(BaseModel):
    """The body of a request that changes settings.

    Only the fields that the client sends change. A field that is missing or ``null`` stays as it
    is, as in ``DeckUpdate``. An unknown field or value gives the status 422.

    Attributes
    ----------
    theme : Theme | None
        The new theme.
    accent : Accent | None
        The new accent color.
    animations : Animations | None
        The new choice about animations.
    """

    model_config = ConfigDict(extra="forbid")

    theme: Theme | None = None
    accent: Accent | None = None
    animations: Animations | None = None
