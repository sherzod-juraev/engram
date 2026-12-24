"""Allow the browser pages of the configured origins to call the API.

A browser lets a page read the response of another origin only if that response says so in the
``Access-Control-Allow-Origin`` header. The middleware of this module adds the header for the
origins of the ``[cors]`` table and answers the preflight request that the browser sends before a
request with the ``Authorization`` header or with a JSON body.

The origins belong to the environment, so they are read from the configuration. The methods and
the headers belong to the API itself, so they are constants of this module and change together
with the endpoints.
"""

from __future__ import annotations

from fastapi.middleware.cors import CORSMiddleware

from engram.core.config import get_cors_settings

# The methods that the endpoints use. `OPTIONS` is answered by the middleware, and `HEAD` is a
# safelisted method that the browser sends without a preflight request.
ALLOWED_METHODS: tuple[str, ...] = ("GET", "POST", "PUT", "PATCH", "DELETE")

# The headers that a page may send besides the safelisted ones. The bearer token travels in
# `Authorization`, and `Content-Type` is listed because the JSON bodies make the browser ask for it.
ALLOWED_HEADERS: tuple[str, ...] = ("Authorization", "Content-Type")


class ConfiguredOriginsCORSMiddleware(CORSMiddleware):
    """Apply the CORS rules to the origins that the configuration file lists.

    The class overrides one method of ``CORSMiddleware``. The configuration is read when a request
    that has an ``Origin`` header arrives, not when the application is created, so importing the
    application does not need the configuration file. The settings are cached, so the file is
    read once.

    The credentials are not allowed, because the API uses a bearer token and no cookie.
    """

    def is_allowed_origin(self, origin: str) -> bool:
        """Tell whether the configuration lists the origin.

        The comparison is exact, so another scheme, host or port is a different origin.

        Parameters
        ----------
        origin : str
            The value of the ``Origin`` header of the request.

        Returns
        -------
        bool
            ``True`` if the origin is in ``allowed_origins``, otherwise ``False``.
        """
        return origin in get_cors_settings().allowed_origins
