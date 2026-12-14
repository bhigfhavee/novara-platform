# Security Policy

## Supported scope

This policy applies to the NOVARA repositories and services maintained by this project.

## Reporting a vulnerability

Do not disclose suspected vulnerabilities in public issues or pull requests. Contact the project maintainers through a private channel associated with the repository and include:
- A concise description and affected component.
- Reproduction steps or a proof of concept that does not access other people's data.
- Potential impact and any suggested mitigation.

Do not include real secrets, personal data, or customer information in the report.

## Security engineering requirements

Changes involving identity, authorization, tenant data, uploads, billing, AI provider calls, or secrets require explicit security review. Server-side authorization is mandatory; hiding a control in the UI is not access control.

Production credentials must never be stored in source control. Security-sensitive changes must include negative tests demonstrating that unauthorized access is denied.

## Current status

This document establishes a reporting and engineering baseline. It does not claim that the application has undergone a security audit or that any production security controls are deployed.
