---
name: api-testing
description: Create comprehensive pytest tests for Field Ops REST API endpoints. Use when implementing, modifying, or validating internal API endpoints and their associated business logic.
---

# Field Ops API Testing Skill

## Objective

Ensure all Field Ops REST API endpoints have comprehensive test coverage that accurately reflects their intended functionality, business logic, and security requirements.

## Reference Materials

Before creating tests, inspect:

- Relevant API specification PNG files.
- Existing Django models and database relationships.
- Relevant serializers, views, and URL configurations.
- Existing authentication and authorization configuration.
- Existing pytest files and fixtures.
- Approved implementation plans.

## Test Location

Create and maintain all API tests within:

`backend/tests/`

Organize tests according to the application and functionality being tested.

## Testing Requirements

For each applicable API endpoint, create tests covering:

### Functional Testing

- Successful API requests.
- Expected HTTP status codes.
- Expected JSON response structures.
- Resource creation, retrieval, updates, and deletion.
- Expected database changes.
- Correct execution of business logic.

### Validation Testing

- Missing required fields.
- Invalid field values.
- Incorrect data types.
- Duplicate resources where uniqueness is required.
- Requests for nonexistent resources.
- Relevant edge cases.

### Authentication Testing

- Authenticated requests.
- Unauthenticated requests.
- Invalid authentication credentials or tokens.
- Login and logout behavior.

### Authorization Testing

- Administrator permissions.
- Technician permissions.
- Resource ownership restrictions.
- Unauthorized resource access.
- Attempts to access restricted endpoints.

## Testing Standards

- Use pytest and pytest-django.
- Use Django REST Framework testing utilities where appropriate.
- Reuse fixtures to reduce duplicated setup.
- Keep tests independent and deterministic.
- Use descriptive test function names.
- Use synthetic test data instead of real company data.
- Test externally observable behavior rather than unnecessary implementation details.
- Mock external API requests when applicable.
- Never contact production systems during testing.

## Restrictions

- Do not modify application business logic to make tests pass.
- Do not weaken assertions to accommodate incorrect implementations.
- Do not introduce functionality outside the approved requirements.
- Do not implement third-party integrations unless explicitly requested.
- Do not execute pytest unless explicitly authorized.

The project owner will independently execute pytest to verify the implementation.

## Deliverables

After creating or modifying tests, report:

- Test files created or modified.
- API endpoints covered.
- Number of test cases created.
- Business logic covered.
- Authentication and authorization scenarios covered.
- Any missing requirements or unresolved testing limitations.

Never claim that tests pass unless they have actually been executed and verified.