"""Define the shape of the legal documents.

The same models check ``documents.json`` when it is read and describe the response of the
endpoint, so the file and the API cannot have two different shapes. An unknown key is refused,
which turns a typing mistake in the file into an error.
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class LegalSection(BaseModel):
    """One part of a document.

    Attributes
    ----------
    heading : str
        The title of the part.
    paragraphs : list[str]
        The text of the part, at least one paragraph of plain text.
    """

    model_config = ConfigDict(extra="forbid")

    heading: str = Field(min_length=1)
    paragraphs: list[str] = Field(min_length=1)


class LegalDocument(BaseModel):
    """One document, such as the Terms of Service.

    Attributes
    ----------
    title : str
        The name of the document.
    sections : list[LegalSection]
        The parts in the order in which they are read.
    """

    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1)
    sections: list[LegalSection] = Field(min_length=1)


class LegalRead(BaseModel):
    """Both documents and the version that they share.

    Attributes
    ----------
    version : str
        The date of the last change of either document, written as ``YYYY-MM-DD``.
    terms : LegalDocument
        The Terms of Service.
    privacy : LegalDocument
        The Privacy Policy.
    """

    model_config = ConfigDict(extra="forbid")

    version: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    terms: LegalDocument
    privacy: LegalDocument
