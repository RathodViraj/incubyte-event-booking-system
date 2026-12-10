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

-   [ ] Write tests for registration behaviour and failure cases.
-   [ ] Implement registration request validation.
-   [ ] Normalize email consistently.
-   [ ] Hash passwords using bcrypt.
-   [ ] Prevent public registration from assigning the admin role.
-   [ ] Implement user creation and duplicate-email handling.
-   [ ] Ensure password hashes are never returned.
-   [ ] Write tests for login success and failure cases.
-   [ ] Implement login and password verification.
-   [ ] Issue JWTs using an environment-provided secret.
-   [ ] Implement JWT authentication middleware.
-   [ ] Test missing, malformed, invalid and expired tokens.
-   [ ] Implement role-based authorization middleware.
-   [ ] Test user access versus admin-only access.
-   [ ] Document authentication endpoints and token usage.
-   [ ] Run tests, review changes, commit and push the authentication
    module.

## 5. Event management module

-   [ ] Write tests for event creation, validation and authorization.
-   [ ] Implement admin-only event creation.
-   [ ] Validate required event fields and field formats.
-   [ ] Enforce unique event codes.
-   [ ] Reject invalid ticket prices and seat counts.
-   [ ] Write tests for listing upcoming events.
-   [ ] Implement listing of upcoming events.
-   [ ] Write tests for event search and filters.
-   [ ] Implement search by name.
-   [ ] Implement search by venue.
-   [ ] Implement search by category.
-   [ ] Implement date-range filtering.
-   [ ] Implement price-range filtering.
-   [ ] Test empty search results and filter boundaries.
-   [ ] Write tests for event updates.
-   [ ] Implement admin-only event updates.
-   [ ] Handle duplicate event codes during updates, including unchanged
    own code.
-   [ ] Write tests for event deletion.
-   [ ] Implement admin-only event deletion and safe handling of
    existing bookings.
-   [ ] Write tests for adding seats.
-   [ ] Implement admin-only seat addition with validation.
-   [ ] Verify unauthenticated and non-admin requests are rejected.
-   [ ] Document event endpoints and query parameters.
-   [ ] Run tests, review changes, commit and push the event module.

## 6. Booking module

-   [ ] Write unit tests for booking business rules before
    implementation.
-   [ ] Write integration tests for booking API behaviour.
-   [ ] Validate ticket quantity as a positive integer.
-   [ ] Reject zero, negative, fractional, missing and non-numeric
    ticket quantities.
-   [ ] Reject booking when requested quantity exceeds available seats.
-   [ ] Reject booking for past or already-started events.
-   [ ] Reject booking for sold-out events.
-   [ ] Implement concurrency-safe seat decrement using a PostgreSQL
    transaction and atomic conditional update or equivalent.
-   [ ] Create booking record in the same transaction as seat decrement.
-   [ ] Store ticket quantity, booking timestamp, confirmed status and
    total price.
-   [ ] Snapshot the ticket price at booking time.
-   [ ] Ensure transaction rollback leaves seats unchanged if booking
    creation fails.
-   [ ] Add tests for exact available-seat boundary.
-   [ ] Add tests for multiple simultaneous booking attempts and
    overselling prevention.
-   [ ] Implement `GET /api/bookings/me`.
-   [ ] Ensure users can only view their own bookings.
-   [ ] Add tests for empty booking history and multiple bookings.
-   [ ] Run tests, review changes, commit and push the booking module.

## 7. Booking cancellation module

-   [ ] Write tests for cancellation rules before implementation.
-   [ ] Allow only the booking owner to cancel.
-   [ ] Reject cancellation by another user.
-   [ ] Reject cancellation after the event starts.
-   [ ] Reject cancellation of an already-cancelled booking.
-   [ ] Implement atomic transition from confirmed to cancelled.
-   [ ] Restore the exact ticket quantity to available seats in the same
    transaction.
-   [ ] Prevent repeated or concurrent cancellation from restoring seats
    twice.
-   [ ] Test rollback when cancellation fails.
-   [ ] Test unknown booking IDs.
-   [ ] Test that cancellation does not affect another event or booking.
-   [ ] Run tests, review changes, commit and push the cancellation
    module.

## 8. Frontend foundation and authentication

-   [ ] Configure React Router.
-   [ ] Create shared layout and navigation components.
-   [ ] Create API client and typed request/response models.
-   [ ] Implement registration form.
-   [ ] Implement login form.
-   [ ] Display validation and API error messages.
-   [ ] Handle authentication state and page refresh.
-   [ ] Implement protected routes.
-   [ ] Implement role-aware navigation without treating frontend checks
    as authorization.
-   [ ] Test important form and navigation behaviour.
-   [ ] Commit and push the frontend authentication module.

## 9. Frontend events and search

-   [ ] Build upcoming-events dashboard.
-   [ ] Display event name, venue, category, date/time, price and
    availability.
-   [ ] Implement event search by name and venue.
-   [ ] Implement category, date-range and price-range filters.
-   [ ] Handle loading, empty, success and error states.
-   [ ] Disable booking for sold-out or already-started events.
-   [ ] Ensure layout is responsive.
-   [ ] Test key event-list and search interactions.
-   [ ] Commit and push the events frontend module.

## 10. Frontend bookings and admin

-   [ ] Implement ticket quantity selection.
-   [ ] Implement booking confirmation and feedback.
-   [ ] Build My Bookings page.
-   [ ] Display booking status, quantity, total price and event details.
-   [ ] Implement cancellation action where allowed.
-   [ ] Handle cancellation errors and successful cancellation.
-   [ ] Build admin event creation form.
-   [ ] Build admin event update form.
-   [ ] Build admin event deletion action with confirmation.
-   [ ] Build admin add-seats action.
-   [ ] Handle validation and server errors consistently.
-   [ ] Test the main user and admin workflows.
-   [ ] Commit and push the completed frontend booking/admin module.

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
