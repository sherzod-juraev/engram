"""Summarize the data of several features for the pages that show many decks at once.

The module only reads. It imports ``decks`` and ``cards``, and neither of them knows it, so the
number of cards of a deck can be shown without a dependency from ``decks`` to ``cards``, which
would be a cycle.
"""
