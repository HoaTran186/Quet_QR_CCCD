<!--
Sync Impact Report
- Version change: 1.0.0 -> 1.1.0 (MINOR: aligned core modules and privacy constraints with Access QR launcher + single-record ephemeral mobile display flow)
- Modified principles:
  - III. Modular Core & Contract-First Boundaries (updated core boundaries from session-list/export to Access QR generation, camera/image decoding, CCCD parsing/validation, and ephemeral display state)
- Added sections / constraints:
  - Non-PII Access QR Policy (under Data Privacy & Security Constraints)
  - Mobile Camera Secure Context (HTTPS) Requirement (under Data Privacy & Security Constraints)
  - Single-Record Ephemeral Display & Auto-Clear (replaced bulk session list & Explicit Data Export constraint)
- Removed sections: None (bulk CSV/JSON export constraint removed from Data Privacy & Security Constraints as out of scope)
- Follow-up TODOs: None
-->

# Quet_Ma_QR_CCCD Constitution

## Core Principles

### I. Privacy-First Local Processing (NON-NEGOTIABLE)
All QR code decoding and Citizen ID (CCCD) personal data parsing MUST execute locally on the user's own device. Personal Identifiable Information (PII) MUST NOT be transmitted to external servers, analytics endpoints, or third-party APIs. Camera video streams and fallback uploaded images MUST remain strictly in volatile memory and MUST NOT be persisted to disk or browser storage.

*Rationale*: Vietnamese CCCD records contain sensitive personal data (full name, ID numbers, date of birth, permanent address); strictly client-side processing guarantees citizen data never leaves their phone and aligns with Vietnam's Personal Data Protection Decree (Decree 13/2023/ND-CP).

### II. Strict CCCD Schema Validation
Every decoded QR payload MUST be validated against the official Vietnamese CCCD pipe-delimited (`|`) UTF-8 format before being displayed as a valid citizen record: 12-digit CCCD number, optional 9-digit legacy CMND number, non-empty UTF-8 full name, valid `DDMMYYYY` date of birth, recognized gender value, non-empty permanent address, and valid `DDMMYYYY` issue date. Non-CCCD QR codes or malformed payloads MUST be rejected with structured, user-actionable Vietnamese error messages.

*Rationale*: Unchecked string splitting produces silent corruption or confusing output if a user accidentally scans the app's own Access QR URL, a payment QR (VietQR), or a partially damaged code.

### III. Modular Core & Contract-First Boundaries
Access QR URL generation, camera/image QR decoding, CCCD payload parsing/validation, and ephemeral display state management MUST be organized as independent modules communicating through explicit, documented contracts. Presentation layers (UI) MUST NOT embed parsing rules, validation logic, or raw camera stream manipulation directly.

*Rationale*: Separating the pure domain core from browser camera/QR rendering adapters keeps business logic deterministic, independently testable, and reusable across devices.

### IV. Test-First Verification with Synthetic Data
CCCD payload parsing, schema validation, calendar date verification, Vietnamese UTF-8 diacritic handling, Access QR URL validation, and ephemeral auto-clear behavior MUST have deterministic automated tests written before or alongside implementation. Real citizen CCCD images or real personal information MUST NEVER be committed to version control, test fixtures, or sample documents; all fixtures MUST be synthetically generated.

*Rationale*: Synthetic test fixtures guarantee edge-case accuracy while eliminating any risk of real citizen PII leaking into source control.

### V. Simplicity & Mobile-First Offline Reliability
Once loaded in a mobile browser, core CCCD camera scanning, decoding, validation, and Access QR rendering MUST operate completely locally without runtime backend APIs or databases. Design choices MUST favor the simplest static client-side architecture (YAGNI) optimized for mobile phone screens.

*Rationale*: Keeping the application a lightweight static web app removes server operating costs, eliminates central PII breach targets, and delivers near-instant camera startup on mobile phones.

## Data Privacy & Security Constraints

- **No PII in Logs**: Application logs, crash reports, and browser console outputs MUST NOT record raw CCCD QR strings, CCCD/CMND numbers, full names, or addresses; only anonymized error codes and timing metrics are permitted.
- **Single-Record Ephemeral Display & Auto-Clear**: Only the currently scanned citizen record MAY exist in volatile RAM. It MUST be immediately replaced upon scanning a new card and MUST be purged immediately when the user taps clear/rescan, closes/leaves the page (`pagehide`), or exceeds the inactivity timeout. Databases, `localStorage`, `sessionStorage`, `IndexedDB`, and cookies MUST NOT store any citizen data.
- **Non-PII Access QR Policy**: Generated Access QR codes MUST encode only the sanitized web application URL (no PII, no personal tokens, no tracking parameters).
- **Mobile Camera Secure Context (HTTPS)**: Because mobile browsers (iOS Safari, Android Chrome) require a secure context (`https://` or `localhost`) for `getUserMedia`, Access QR generation MUST validate the target URL scheme and warn operators if a non-HTTPS URL is used.
- **Synthetic Test Policy**: All automated tests, sample QR images, and documentation examples MUST use clearly synthetic ID numbers (e.g., `001200000001`) and fictional Vietnamese names.

## Development Workflow & Quality Gates

- **Spec-Driven Delivery**: Every feature MUST progress through the Spec Kit lifecycle (`constitution` -> `specify` -> `plan` -> `tasks` -> `analyze` -> `implement`) before application code is written.
- **Constitution Check Gate**: Every `plan.md` MUST pass an explicit Constitution Check prior to Phase 0 research and again after Phase 1 design. Any deviation MUST be documented in Complexity Tracking with explicit justification.
- **Independent Story Verification**: Each User Story in `spec.md` and `tasks.md` MUST remain independently testable so Priority 1 (P1) delivers a complete, verifiable MVP on its own.

## Governance

This constitution supersedes ad-hoc implementation conventions for the `Quet_Ma_QR_CCCD` project.

- **Amendment Procedure**: Changes to principles or constraints require updating `.specify/memory/constitution.md`, documenting the change rationale in the Sync Impact Report, reviewing affected specifications and plans for alignment, and bumping the constitution version.
- **Versioning Policy**:
  - **MAJOR**: Removal or backward-incompatible redefinition of an existing principle or non-negotiable constraint.
  - **MINOR**: Addition of a new principle, governance section, or materially expanded requirement.
  - **PATCH**: Editorial clarifications, wording improvements, or typo corrections without semantic impact.
- **Compliance Review**: Every specification review (`/speckit-analyze`) and implementation review MUST verify compliance with all five Core Principles and Data Privacy & Security Constraints.

**Version**: 1.1.0 | **Ratified**: 2026-12-06 | **Last Amended**: 2026-12-06
