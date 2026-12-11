# Todo -- Incubyte Event Ticket Booking System

Tasks are grouped by module. Complete them in order where practical. A
module is complete only after its tests pass, its changes are committed,
and the commit is pushed to the remote repository.

## 1. Repository and project foundation

-   [x] Create `backend/` and `frontend/` project directories.
-   [x] Initialize the backend with Node.js, TypeScript and Express.
-   [x] Initialize the frontend with React, TypeScript and Vite.
-   [x] Configure Tailwind CSS.
-   [x] Configure ESLint and Prettier.
-   [x] Configure Jest and Supertest for backend testing.
-   [x] Configure frontend testing tools if needed.
-   [x] Add `.gitignore`.
-   [x] Add `.env.example` files with placeholders only.
-   [x] Configure PostgreSQL connection.
-   [x] Configure Prisma and create the initial schema/migration.
-   [x] Add health-check endpoint and verify backend startup.
-   [x] Document local setup commands.
-   [x] Run initial checks and commit/push the completed foundation
    module.

## 2. Database model and constraints

-   [x] Define User model with unique email, password hash and role.
-   [x] Define Event model with unique event code, name, venue,
    category, date/time, ticket price and available seats.
-   [x] Define Booking model with user, event, ticket quantity, total
    price, booking timestamp and status.
-   [x] Define relationships and foreign keys.
-   [x] Add database constraints for unique email and event code.
-   [x] Ensure numeric fields cannot contain invalid negative values
    where supported by the schema.
-   [x] Decide and document safe event-deletion behaviour when bookings
    exist.
-   [x] Add migrations and verify them against PostgreSQL.
-   [x] Commit and push the completed database module.

## 3. Shared backend foundation

-   [x] Create application and server entry points separately.
-   [x] Configure environment validation.
-   [x] Configure JSON parsing and CORS.
-   [x] Implement a consistent API error format.
-   [x] Add centralized error-handling middleware.
-   [x] Add request validation conventions.
-   [x] Add a not-found route handler.
-   [x] Add tests for error handling and health check.
-   [x] Commit and push the completed backend foundation module.

## 4. Authentication module

-   [x] Write tests for registration behaviour and failure cases.
-   [x] Implement registration request validation.
-   [x] Normalize email consistently.
-   [x] Hash passwords using bcrypt.
-   [x] Prevent public registration from assigning the admin role.
-   [x] Implement user creation and duplicate-email handling.
-   [x] Ensure password hashes are never returned.
-   [x] Write tests for login success and failure cases.
-   [x] Implement login and password verification.
-   [x] Issue JWTs using an environment-provided secret.
-   [x] Implement JWT authentication middleware.
-   [x] Test missing, malformed, invalid and expired tokens.
-   [x] Implement role-based authorization middleware.
-   [x] Test user access versus admin-only access.
-   [x] Document authentication endpoints and token usage.
-   [x] Run tests, review changes, commit and push the authentication
    module.

## 5. Event management module

-   [x] Write tests for event creation, validation and authorization.
-   [x] Implement admin-only event creation.
-   [x] Validate required event fields and field formats.
-   [x] Enforce unique event codes.
-   [x] Reject invalid ticket prices and seat counts.
-   [x] Write tests for listing upcoming events.
-   [x] Implement listing of upcoming events.
-   [x] Write tests for event search and filters.
-   [x] Implement search by name.
-   [x] Implement search by venue.
-   [x] Implement search by category.
-   [x] Implement date-range filtering.
-   [x] Implement price-range filtering.
-   [x] Test empty search results and filter boundaries.
-   [x] Write tests for event updates.
-   [x] Implement admin-only event updates.
-   [x] Handle duplicate event codes during updates, including unchanged
    own code.
-   [x] Write tests for event deletion.
-   [x] Implement admin-only event deletion and safe handling of
    existing bookings.
-   [x] Write tests for adding seats.
-   [x] Implement admin-only seat addition with validation.
-   [x] Verify unauthenticated and non-admin requests are rejected.
-   [x] Document event endpoints and query parameters.
-   [x] Run tests, review changes, commit and push the event module.

## 6. Booking module

-   [x] Write unit tests for booking business rules before
    implementation.
-   [x] Write integration tests for booking API behaviour.
-   [x] Validate ticket quantity as a positive integer.
-   [x] Reject zero, negative, fractional, missing and non-numeric
    ticket quantities.
-   [x] Reject booking when requested quantity exceeds available seats.
-   [x] Reject booking for past or already-started events.
-   [x] Reject booking for sold-out events.
-   [x] Implement concurrency-safe seat decrement using a PostgreSQL
    transaction and atomic conditional update or equivalent.
-   [x] Create booking record in the same transaction as seat decrement.
-   [x] Store ticket quantity, booking timestamp, confirmed status and
    total price.
-   [x] Snapshot the ticket price at booking time.
-   [x] Ensure transaction rollback leaves seats unchanged if booking
    creation fails.
-   [x] Add tests for exact available-seat boundary.
-   [x] Add tests for multiple simultaneous booking attempts and
    overselling prevention.
-   [x] Implement `GET /api/bookings/me`.
-   [x] Ensure users can only view their own bookings.
-   [x] Add tests for empty booking history and multiple bookings.
-   [x] Run tests, review changes, commit and push the booking module.

## 7. Booking cancellation module

-   [x] Write tests for cancellation rules before implementation.
-   [x] Allow only the booking owner to cancel.
-   [x] Reject cancellation by another user.
-   [x] Reject cancellation after the event starts.
-   [x] Reject cancellation of an already-cancelled booking.
-   [x] Implement atomic transition from confirmed to cancelled.
-   [x] Restore the exact ticket quantity to available seats in the same
    transaction.
-   [x] Prevent repeated or concurrent cancellation from restoring seats
    twice.
-   [x] Test rollback when cancellation fails.
-   [x] Test unknown booking IDs.
-   [x] Test that cancellation does not affect another event or booking.
-   [x] Run tests, review changes, commit and push the cancellation
    module.

## 8. Frontend foundation and authentication

-   [x] Configure React Router.
-   [x] Create shared layout and navigation components.
-   [x] Create API client and typed request/response models.
-   [x] Implement registration form.
-   [x] Implement login form.
-   [x] Display validation and API error messages.
-   [x] Handle authentication state and page refresh.
-   [x] Implement protected routes.
-   [x] Implement role-aware navigation without treating frontend checks
    as authorization.
-   [x] Test important form and navigation behaviour.
-   [x] Commit and push the frontend authentication module.

## 9. Frontend events and search

-   [x] Build upcoming-events dashboard.
-   [x] Display event name, venue, category, date/time, price and
    availability.
-   [x] Implement event search by name and venue.
-   [x] Implement category, date-range and price-range filters.
-   [x] Handle loading, empty, success and error states.
-   [x] Disable booking for sold-out or already-started events.
-   [x] Ensure layout is responsive.
-   [x] Test key event-list and search interactions.
-   [x] Commit and push the events frontend module.

## 10. Frontend bookings and admin

-   [x] Implement ticket quantity selection.
-   [x] Implement booking confirmation and feedback.
-   [x] Build My Bookings page.
-   [x] Display booking status, quantity, total price and event details.
-   [x] Implement cancellation action where allowed.
-   [x] Handle cancellation errors and successful cancellation.
-   [x] Build admin event creation form.
-   [x] Build admin event update form.
-   [x] Build admin event deletion action with confirmation.
-   [x] Build admin add-seats action.
-   [x] Handle validation and server errors consistently.
-   [x] Test the main user and admin workflows.
-   [x] Commit and push the completed frontend booking/admin module.

## 11. End-to-end verification and quality

-   [ ] Verify registration and login flow.
-   [ ] Verify user and admin permissions.
-   [ ] Verify event creation, listing, search, update, deletion and
    seat addition.
-   [ ] Verify successful booking and seat decrement.
-   [ ] Verify insufficient seats and invalid booking requests.
-   [ ] Verify concurrent booking does not oversell.
-   [ ] Verify booking history privacy.
-   [ ] Verify cancellation ownership and event-start restriction.
-   [ ] Verify cancellation restores seats exactly once.
-   [ ] Run the complete backend test suite.
-   [ ] Run frontend tests.
-   [ ] Run type checking and linting.
-   [ ] Fix critical defects and add regression tests.
-   [ ] Generate a test report from actual test output.
-   [ ] Commit and push final quality fixes.

## 12. Documentation and submission

-   [ ] Write project overview and feature list in README.
-   [ ] Document prerequisites and environment variables.
-   [ ] Document database setup and migrations.
-   [ ] Document backend and frontend startup commands.
-   [ ] Document API endpoints and authorization requirements.
-   [ ] Add screenshots of the working application.
-   [ ] Add a `My AI Usage` section describing tools, use cases and
    reflection.
-   [ ] Export or save complete, unedited AI chat histories for every
    tool/session used.
-   [ ] Put AI histories in the root `prompts/` directory in the
    required formats.
-   [ ] Verify that AI-assisted commits include the required co-author
    trailers.
-   [ ] Verify `.env`, credentials and secrets are not committed.
-   [ ] Verify the repository is public or prepare and verify a Git
    bundle.
-   [ ] Verify all work is committed and pushed.
-   [ ] Verify the README setup instructions from a clean checkout if
    practical.
-   [ ] Capture final screenshots.
-   [ ] Perform a final submission checklist against the assessment PDF.
-   [ ] Submit the repository link or verified Git bundle.
