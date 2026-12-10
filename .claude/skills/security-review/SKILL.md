---
name: security-review
description: Review Field Ops for security vulnerabilities, unauthorized access, and potential data exposure. Use after feature implementation or before deployment.
---

# Field Ops Security Review

## Objective

Identify security vulnerabilities and protect company data, technician accounts, service reports, location records, and integration credentials.

## Review Requirements

### Authentication and Authorization
- Verify secure password hashing and token handling.
- Ensure protected endpoints require authentication.
- Verify administrator and technician permissions.
- Prevent unauthorized resource access and privilege escalation.
- Ensure permissions are enforced server-side.

### Data Protection and Validation
- Prevent sensitive information from appearing in API responses or logs.
- Verify serializer validation and database access restrictions.
- Prevent unauthorized modification of protected fields.
- Ensure safe database queries and input handling.

### Configuration and Infrastructure
- Verify secure environment variable and credential management.
- Ensure secrets are excluded from GitHub.
- Review Django settings, CORS, CSRF, Docker, and Nginx configurations.
- Verify production HTTPS and database access restrictions.
- Identify vulnerable dependencies where possible.

### Third-Party Integrations
- Verify secure OAuth credential and token handling.
- Enforce least-privilege API permissions.
- Validate incoming webhook notifications.
- Skip this section until integrations are implemented.

## Documentation

Document all security reviews in a single cumulative file:

`security_findings/SECURITY_FINDINGS.md`

Create the folder and file if they do not exist.

Append each new review to the existing file. Never overwrite or remove previous findings, and never create separate review files.

Begin every review entry with the following format:

# YYYY-MM-DD | HH:MM:SS Timezone | Review Title

## Review Scope

## Security Findings

For each finding, include:

- Severity: Critical, High, Medium, Low, or Informational.
- Affected file and line number.
- Description and supporting evidence.
- Potential business impact.
- Recommended remediation.
- Verification status.

## Summary

Summarize findings, prioritized recommendations, and remaining risks.

## Restrictions

- Do not modify application code without approval.
- Do not expose credentials or sensitive information.
- Do not perform destructive testing.
- Distinguish confirmed vulnerabilities from potential risks.
- Never claim the application is completely secure.
- Wait for approval before implementing remediation.