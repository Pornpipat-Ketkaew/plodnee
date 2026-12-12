# Changelog

## 1.1.0 - 2026-12-12
Changes from the professional audit (see docs/AUDIT.md).

### Fixed
- Amounts pasted with commas ("48,000") were read as 48. Inputs now accept commas, spaces and Thai digits, and flag text that is not a number.
- A card with no minimum payment was not reported as growing.
- A flat-rate loan with more installments left than its whole term produced a meaningless balance; it is now rejected with a message.
- Imported files could carry extreme values; every value is now capped.

### Added
- Per-debt messages saying what is missing before a debt can join the plan.
- Undo after removing a debt; focus moves to a new debt's name.
- Note and "not allocated" row when only fixed-installment loans remain.
- Offline support, install to home screen, share preview image, robots.txt, skip link.
- "Rules as of" date in the method notes; version number in the footer.
- CodeQL scanning; build step in CI; 23 more unit tests and 6 more browser tests.

### Changed
- UI split into components; native form controls follow dark mode.

## 1.0.0 - 2026-12-12
First release.
