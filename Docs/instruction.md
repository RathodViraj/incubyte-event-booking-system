# Instructions for AI Coding Agent

## 1. Project objective

Build the Event Ticket Booking System described in the Incubyte
assessment. Treat the assessment PDF as the source of truth for required
features and business rules.

The goal is not merely to make the application work. Build it using
disciplined Test-Driven Development (TDD), clean code, clear separation
of responsibilities, meaningful tests, and a transparent Git history.

The developer must understand and be able to explain every
implementation decision. Do not generate large amounts of code and ask
the developer to accept it blindly.

## 2. Required technology stack

Use this stack consistently. Do not introduce alternatives without first
explaining the reason and receiving approval.

### Backend

-   Node.js
-   TypeScript
-   Express
-   PostgreSQL
-   Redis
-   Prisma ORM
-   Zod for request/input validation
-   JSON Web Tokens (JWT) for authentication
-   bcrypt for password hashing
-   Jest for unit tests
-   Supertest for HTTP/API integration tests

### Frontend

-   React
-   TypeScript
-   Vite
-   Tailwind CSS
-   React Router for navigation
-   A small, straightforward API client using `fetch` or Axios (prefer
    `fetch` unless a clear need for Axios exists)

### Development and quality

-   npm
-   Git
-   ESLint and Prettier
-   Environment variables via `.env`
-   A separate PostgreSQL database/schema for automated tests
-   GitHub Actions CI is desirable after core requirements and tests are
    complete

Do not use an in-memory database as the application database. PostgreSQL
must persist application data.

## 3. Architecture and code organization

Use a modular monolith. Do not use microservices.

Organize backend code by feature/module, with clear separation
between: - Routes: map HTTP paths and methods. - Controllers: translate
HTTP requests/responses. - Services: implement business rules and use
cases. - Repositories/data-access layer: encapsulate Prisma/database
operations where useful. - Middleware: authentication, authorization,
error handling. - Schemas/validators: validate incoming data. - Tests:
unit tests for business logic and integration tests for API/database
behaviour.

Keep the design pragmatic. Do not create abstractions that add
complexity without a real benefit.

Suggested backend structure:

``` text
backend/
  prisma/
    schema.prisma
    migrations/
  src/
    config/
    middleware/
    modules/
      auth/
      users/
      events/
      bookings/
    utils/
    app.ts
    server.ts
  tests/
    unit/
    integration/
  package.json
```

Suggested frontend structure:

``` text
frontend/
  src/
    api/
    components/
    features/
      auth/
      events/
      bookings/
      admin/
    pages/
    routes/
    types/
    App.tsx
    main.tsx
  package.json
```

Keep frontend and backend independently runnable. Add root-level
documentation and scripts only when useful.

## 4. Mandatory development workflow: TDD

Follow Red-Green-Refactor for each behaviour:

1.  Clarify the requirement and identify expected behaviour.
2.  List normal, invalid, boundary, edge and failure cases.
3.  Write a focused test that describes one behaviour.
4.  Run it and confirm it fails for the expected reason (RED).
5.  Implement the smallest change that makes it pass (GREEN).
6.  Run relevant tests.
7.  Refactor for readability and maintainability without changing
    behaviour.
8.  Run the relevant tests again.
9.  Review the diff and ensure no unrelated changes were introduced.
10. Commit the completed module using a clear conventional commit
    message.

Do not write the whole implementation first and add tests afterward. Do
not make tests pass by weakening/removing assertions or skipping tests.

For each meaningful backend feature, include: - Unit tests for business
logic. - API integration tests for request/response,
authentication/authorization and persistence where relevant. - Boundary
and negative tests. - Regression tests for every bug fixed.

Do not chase an arbitrary coverage percentage at the expense of
meaningful tests. Aim for strong coverage of business rules, especially
booking, cancellation, authorization, validation and concurrency.

## 5. Test-case coverage expectations

Think through and test the following cases. Add tests before
implementing the corresponding behaviour.

### Authentication and users

-   Successful registration.
-   Missing required fields.
-   Invalid email format.
-   Invalid password or password policy, if one is defined.
-   Duplicate email (case-insensitive if email normalization is
    implemented).
-   Password is hashed and never returned in API responses.
-   Successful login.
-   Incorrect password.
-   Unknown email.
-   Malformed request body.
-   Missing token.
-   Invalid token.
-   Expired token.
-   Malformed `Authorization` header.
-   Protected endpoint rejects unauthenticated users.
-   User role cannot access admin-only endpoints.
-   Admin can access admin-only endpoints.
-   Registration must not allow a client to self-assign the admin role.
-   Consistent error response without leaking secrets or stack traces.

### Event management

-   Admin can create an event with valid data.
-   Non-admin and unauthenticated users cannot create events.
-   Required fields are validated.
-   Event code is unique.
-   Duplicate event code is rejected on create.
-   Updating an event to another event's code is rejected.
-   Updating an event while retaining its own code is allowed.
-   Event ID not found on update/delete.
-   Admin can update and delete events.
-   Non-admin cannot update/delete or add seats.
-   Ticket price cannot be negative.
-   Seat count cannot be negative or fractional.
-   Event date/time validation.
-   Listing returns upcoming events only, according to the assessment
    requirement.
-   Search by event name, venue, category, date range and price range.
-   Search with no matches returns an empty collection.
-   Search handles partial text and case consistently.
-   Date-range boundaries are handled correctly.
-   Minimum/maximum price boundaries are handled correctly.
-   Invalid filters are rejected clearly.
-   Sold-out events remain visible if they are upcoming; booking is
    disabled in the UI.
-   Deleting an event with existing bookings must not cause orphaned or
    inconsistent records. Choose and document a safe policy consistent
    with the schema (for example, prevent deletion when bookings exist).

### Booking

-   Authenticated user can book one or more tickets.
-   Unauthenticated user cannot book.
-   Ticket count must be an integer.
-   Zero, negative, fractional, missing and non-numeric ticket counts
    are rejected.
-   Ticket count greater than available seats is rejected.
-   Invalid booking does not change available seats.
-   Booking for a past or already-started event is rejected.
-   Booking for a sold-out event is rejected.
-   Successful booking creates a persisted booking record.
-   Booking stores user, event, ticket quantity, booking timestamp and
    confirmed status.
-   Total price uses the ticket price at booking time multiplied by
    ticket quantity.
-   Later event price changes do not alter an existing booking's total.
-   Available seats decrease by exactly the booked quantity.
-   Booking failure rolls back seat changes.
-   Two or more concurrent booking attempts cannot oversell the event.
-   A request that loses a concurrency race receives a clear failure
    response.
-   Each booking belongs to exactly one user and one event.
-   User can view only their own bookings.
-   Booking list includes the relevant event and booking details without
    exposing another user's data.

### Cancellation

-   Booking owner can cancel before the event starts.
-   Another user cannot cancel the booking.
-   Unauthenticated user cannot cancel.
-   Cancellation after event start is rejected.
-   Already-cancelled booking cannot be cancelled again.
-   Successful cancellation changes status to cancelled.
-   Successful cancellation restores exactly the number of seats booked.
-   Repeated or concurrent cancellation must not restore seats more than
    once.
-   Cancellation and seat restoration occur atomically in one database
    transaction.
-   Failed cancellation does not partially update booking or event data.
-   Unknown booking ID returns an appropriate not-found response.

### Frontend

-   Registration and login validation and useful error messages.
-   Authentication state is handled consistently on refresh.
-   Protected pages/routes redirect or show an appropriate
    unauthenticated state.
-   Event list displays upcoming events.
-   Search/filter controls call the correct API parameters.
-   Loading, empty, success and error states are handled.
-   Booking quantity must be a positive whole number.
-   Booking is disabled when sold out or event has started.
-   API remains the authority for booking validation; frontend checks
    are not security controls.
-   Booking confirmation reflects the server response.
-   My Bookings shows only the current user's bookings.
-   Cancel action is unavailable when cancellation is not allowed and
    handles server rejection.
-   Admin controls are shown only to admins, while backend authorization
    remains mandatory.
-   Forms prevent duplicate submissions while requests are in progress.
-   Responsive layout works on mobile and desktop.
-   No secrets or private keys are embedded in frontend code.

### Cross-cutting and reliability

-   Consistent HTTP status codes, custom application error codes, and
    standardized error response shape.
-   No secrets committed to Git.
-   Environment variables are validated at startup.
-   Database constraints enforce important uniqueness and relationships.
-   Dates are stored/handled consistently (UTC on the server; display in
    local time where appropriate).
-   Tests do not depend on execution order.
-   Tests clean up their data and use an isolated test database.
-   No flaky tests, disabled tests or placeholder assertions in the
    final suite.
-   No sensitive information in logs.
-   No SQL injection through search/filter inputs.
-   No unhandled promise rejections or swallowed errors.

## 6. Critical booking correctness

Booking and cancellation are the highest-risk business operations.

Use PostgreSQL transactions. Prevent overselling with an atomic
conditional update or an equivalent concurrency-safe approach. Do not
implement booking as a simple read-then-write sequence without
concurrency protection.

The seat decrement and booking insertion must commit or roll back
together.

Cancellation must atomically transition a confirmed booking to cancelled
and restore seats exactly once. Use a conditional state transition or
row locking/transaction strategy so repeated or concurrent cancellation
cannot double-restore seats.

Add tests that exercise simultaneous booking/cancellation requests
against PostgreSQL. If the chosen test setup cannot reliably simulate
concurrency, explain the limitation and add the strongest practical
integration test possible. Do not claim concurrency safety without a
database-level safeguard.

## 7. API and security expectations

Implement the endpoints and access rules specified in the assessment: -
`POST /api/auth/register` - `POST /api/auth/login` -
`POST /api/events` - `GET /api/events` - `GET /api/events/search` -
`PUT /api/events/:id` - `DELETE /api/events/:id` -
`POST /api/events/:id/book` - `POST /api/events/:id/add-seats` -
`GET /api/bookings/me` - `POST /api/bookings/:id/cancel`

Use the assessment's specified admin-only and user-owned access rules.

Additional safeguards: - Hash passwords with bcrypt; never store
plaintext passwords. - Never return password hashes. - Sign JWTs using a
secret from environment variables. - Validate and normalize input at the
API boundary. - Enforce authorization on the backend, not only in
React. - Use parameterized database access through Prisma. - Avoid
exposing internal exception details to clients. - Configure CORS
deliberately for the frontend origin. - Do not commit `.env` files or
credentials; provide `.env.example`.

### Custom error codes and API error format

All API error responses must return a consistent JSON structure with a
machine-readable numeric custom error `code`, a human-readable `message`,
and optional `details` (e.g., field-level validation issues):

```json
{
  "success": false,
  "error": {
    "code": 50002,
    "message": "Requested tickets exceed available seats",
    "details": []
  }
}
```

Use a pre-defined `ERRORS` catalog backed by `RequestError(message, errorCode, statusCode)`.
Never construct `new RequestError(...)` inline in controllers or services, and never return
bare generic status codes without a named `ERRORS` entry.

Numeric error-code ranges by domain:

-   `1xxxx` -- Common / general errors (`10001` `DATABASE_ERROR`, `10002` `INVALID_REQUEST_BODY`, `10003` `INVALID_QUERY_PARAMETER`, `10004` `UNHANDLED_ERROR`, `10005` `INTERNAL_SERVER_ERROR`, `10006` `ROUTE_NOT_FOUND`, `10007` `INVALID_PARAMS`, `10008` `VALIDATION_ERROR`, `10009` `RESOURCE_NOT_FOUND`, `10010` `DUPLICATE_RESOURCE`)
-   `2xxxx` -- Authentication & authorization errors (`20001` `NO_TOKEN_PROVIDED`, `20002` `INVALID_AUTH_TOKEN`, `20003` `TOKEN_EXPIRED`, `20005` `UNAUTHORIZED`, `20006` `FORBIDDEN`, `20007` `ADMIN_ONLY_ROUTE`, `20008` `JWT_SECRET_NOT_CONFIGURED`, `20009` `INSUFFICIENT_PERMISSIONS`, `20010` `INVALID_CREDENTIALS`)
-   `3xxxx` -- User domain errors (`30001` `USER_NOT_FOUND`, `30002` `EMAIL_ALREADY_EXISTS`)
-   `4xxxx` -- Event management errors (`40001` `EVENT_NOT_FOUND`, `40002` `EVENT_CODE_ALREADY_EXISTS`, `40003` `EVENT_HAS_BOOKINGS`, `40004` `EVENT_ALREADY_STARTED`, `40005` `EVENT_SOLD_OUT`, `40006` `INVALID_EVENT_DATE`)
-   `5xxxx` -- Booking & cancellation errors (`50001` `BOOKING_NOT_FOUND`, `50002` `INSUFFICIENT_SEATS`, `50003` `INVALID_TICKET_COUNT`, `50004` `BOOKING_ALREADY_CANCELLED`, `50005` `CANCELLATION_WINDOW_CLOSED`, `50006` `BOOKING_OWNERSHIP_REQUIRED`)

Unhandled exceptions must be converted via `handleUnknownError(error)` to
`ERRORS.UNHANDLED_ERROR` (`500`, `10004`) without exposing stack traces or internal details.

Do not invent unnecessary features such as payment processing, email
delivery, seat maps, coupons, waitlists or social login unless the
assessment explicitly requires them.

## 8. Git workflow: commit and push after every module

Use a fresh repository created specifically for this assessment. The
first commit must be made after receiving the assessment.

After each module is successfully completed: 1. Run the module's
relevant tests. 2. Run linting/type-checking where configured. 3. Review
the diff and remove debug code. 4. Update documentation if the module
changes setup or API behaviour. 5. Commit the module with a clear
message. 6. Push the commit to the remote Git repository. 7. Confirm the
push succeeded before moving to the next module.

Do not wait until the end to push. Do not combine unrelated modules into
one large commit.

Use descriptive messages, for example: -
`chore: initialize TypeScript backend and test tooling` -
`feat(auth): implement registration with password hashing` -
`feat(auth): add login and JWT authentication` -
`feat(events): implement event creation and listing` -
`feat(bookings): add transactional ticket booking` -
`feat(bookings): implement safe booking cancellation`

Follow the assessment's AI co-authorship requirement for every commit
where AI assistance was used. Add the required `Co-authored-by` trailer
after two blank lines, using the correct identity for the AI tool
involved. Be transparent about AI contributions.

Never force-push or rewrite shared history unless explicitly requested.

## 9. AI usage and prompt-history compliance

The assessment requires: - A README section titled `My AI Usage`. -
Disclosure of tools used and how they were used. - Reflection on how AI
affected the workflow. - AI chat history in a root-level `prompts/`
folder. - Complete, unedited histories for every AI session used on the
assessment, in the tool's native export format where available. - If a
tool cannot export history, save a complete copy and identify the
tool. - Do not summarize or edit the history. Redact only credentials,
personal information and local file paths as permitted by the
assessment.

Do not claim that a conversation was exported or saved unless the
developer has actually done so. Remind the developer to export/save the
complete history before submission.

## 10. What not to do

-   Do not skip TDD or add tests only after implementation.
-   Do not generate the entire application in one pass.
-   Do not copy code from another repository or another candidate.
-   Do not reuse an earlier Incubyte assessment repository.
-   Do not use an in-memory database for application persistence.
-   Do not use microservices.
-   Do not add unnecessary libraries or architecture layers.
-   Do not overengineer or build features outside the assessment.
-   Do not prioritize visual polish over correct business logic.
-   Do not trust frontend validation for security or business rules.
-   Do not ignore database transactions or concurrency for
    booking/cancellation.
-   Do not suppress failing tests, weaken assertions or leave
    placeholder tests.
-   Do not commit secrets, generated build output or dependency folders.
-   Do not claim a feature is complete until its tests pass and its
    changes are committed and pushed.
-   Do not fabricate test results, deployment status or Git push
    success.

## 11. Definition of done for each module

A module is complete only when: - Requirements and edge cases are
understood. - Tests were written first and the RED-GREEN-REFACTOR
sequence is reflected in the work. - Relevant unit and integration tests
pass. - Critical negative and boundary cases are covered. - Code is
typed, readable and reasonably small. - Validation and error handling
are consistent. - No unrelated changes or debug code remain. -
README/API documentation is updated where needed. - Git commit is
created and pushed. - AI co-authorship is included where required.

## 12. Final deliverables checklist

Before submission, ensure the repository contains: - Complete backend
and frontend source. - Database schema and migrations. - `.env.example`
with placeholders only. - Clear README with project overview and local
setup instructions. - API documentation or endpoint summary. -
Screenshots of the working application. - A test report with actual test
command output/results. - Mandatory `My AI Usage` section. - Complete AI
conversation history under `prompts/`. - Git history showing incremental
TDD-oriented development. - Optional live deployment and CI/CD only if
core requirements are already complete.

The final submission must be reproducible from the README. Verify setup
and tests from a clean checkout if practical.
