# Legal

The feature `legal` serves the Terms of Service and the Privacy Policy. It has no table. The text
of both documents and the one version that they share are in
[`documents.json`](../../../backend/engram/features/legal/documents.json), so a change of the wording
needs no change of the code.

| Module | Content |
|:-------|:--------|
| `documents.json` | The version and the two documents, each a title and a list of sections with paragraphs |
| `schemas.py` | `LegalRead` and its parts, which check the file and describe the response |
| `service.py` | `get_legal_documents`, which reads the file once, and `current_version` |
| `router.py` | `GET /legal`, open without a token |

- **The documents are in the backend.** The frontend shows what the endpoint returns, so the text
  that a visitor reads and the version that the backend knows cannot disagree.
- **The version is a date.** A change of either document changes it. Earlier texts are in the
  history of git.
- **Other features use `current_version`** and do not read the file.
