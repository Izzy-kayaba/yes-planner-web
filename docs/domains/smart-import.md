# Smart Import (Guests, Seating, Budget)

Smart Import uses the existing Sapphire AI entitlement and configuration. When AI access is inactive, the entry point is visible but non-interactive. Server-side authorization is enforced for extraction, review and confirmation.

Users can upload JPG, PNG, WebP, PDF, Excel (XLSX/XLS), CSV, Word (DOCX), or UTF-8 text, up to 3 MB. Mobile users can use the camera. Only the selected file is sent to the AI provider when the user explicitly chooses Extract; file names are replaced with neutral names, and responses are not stored by the API. Document content is treated as untrusted data. Imports are limited to 50 rows per batch, with review, editable rows and explicit confirmation.

- Guests: create pending invitations as records only; no invitations or collaborator notifications are sent. Required contact fields and suspected duplicates must be resolved.
- Seating: match existing guests uniquely, preserve existing assignments, validate capacity and chairs, and create tables or assign seats only after confirmation. Optional chair numbers use `Name | number` (one-based).
- Budget: create new items with verified nonnegative committed and planned minor-unit values in ZAR or USD. Never infer a missing amount or create a payment.

All confirmed records are written atomically in a database transaction. If the database can't support a transaction, the import fails safely. No source files are retained in the Yes Planner workspace. End-to-end paid-account/provider extraction and persistence must be verified before releasing to production.
