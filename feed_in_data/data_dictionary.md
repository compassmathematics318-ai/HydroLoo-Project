# Data Dictionary — Sample Water Advisory Records

All records are **fictional** and marked `is_sample = Sample`.  
Never use real personal or private data.

| Field | Type | Unit | Required | Allowed Values | When Missing | Source |
|-------|------|------|----------|----------------|--------------|--------|
| record_id | text | — | Yes | SAMPLE-### | — | Generated |
| location_name | text | — | Yes | Any place name | — | Fictional |
| municipality | text | — | Yes | e.g. Barrie | — | Fictional |
| province | text | — | Yes | Ontario | — | Fictional |
| advisory_status | text | — | No | Active, Clear, Unknown | Treat as **Unknown** (never assume Clear or zero) | Fictional |
| advisory_type | text | — | No | Boil Water, Do Not Use, None, Unknown | Treat as Unknown | Fictional |
| date_issued | date | YYYY-MM-DD | No | Valid date or blank | Treat as Unknown | Fictional |
| date_last_updated | date | YYYY-MM-DD | No | Valid date or blank | Treat as Unknown | Fictional |
| source_agency | text | — | No | Agency name or blank | Treat as Unknown | Fictional |
| notes | text | — | No | Free text | — | Fictional |
| is_sample | text | — | Yes | Sample | — | Required marker |

## Rules
- **Unknown stays unknown.** Blank, null, or missing values must never be treated as zero, false, or “safe/current”.
- **Outdated records** (e.g. SAMPLE-004 from 2025) must show their date and not be treated as current.
- **Duplicates**: If two records appear to describe the same place, link them but keep both originals.
- All data is demonstration-only. This is not a real service.
