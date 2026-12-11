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

## 10. Existing improvements and GST calculation

### Backend

- [ ] Update monetary value handling to consistently use INR.
- [ ] Ensure monetary calculations use decimal-safe types.
- [ ] Prevent admin accounts from booking tickets.
- [ ] Enforce admin booking restrictions at the backend API/service level.
- [ ] Add tests to verify that admin accounts cannot create bookings.
- [ ] Introduce ticket classes for events.
- [ ] Allow a minimum of 1 and maximum of 10 ticket classes per event.
- [ ] Define ticket class fields, including class name, ticket price and
    available seats.
- [ ] Validate ticket class names, prices and available seat quantities.
- [ ] Maintain seat availability separately for each ticket class.
- [ ] Update booking logic to accept a selected ticket class.
- [ ] Update cancellation logic to restore seats to the correct ticket
    class.
- [ ] Add database constraints and validation for ticket class limits.
- [ ] Add an optional Google Maps URL field to events.
- [ ] Validate the optional Google Maps URL.
- [ ] Allow the venue map link to be added, updated or removed when
    updating an event.
- [ ] Return the map URL in event details API responses.
- [ ] Add a manually configurable GST rate to events.
- [ ] Allow admins to configure the GST percentage during event
    creation and update.
- [ ] Validate GST rate input.
- [ ] Implement a reusable pricing calculation service.
- [ ] Calculate base amount, GST amount and final payable amount.
- [ ] Calculate GST using the selected ticket class price and booking
    quantity.
- [ ] Store the GST rate and calculated amounts as a booking snapshot.
- [ ] Ensure existing bookings retain their original GST calculation
    when an event's GST rate changes.
- [ ] Return the complete pricing breakdown in booking API responses.
- [ ] Ensure GST calculation, booking creation and seat deduction happen
    within the same database transaction.
- [ ] Add tests for different GST rates and ticket quantities.
- [ ] Add tests for decimal precision and rounding.
- [ ] Add tests for GST snapshot behaviour after an event's GST rate
    changes.
- [ ] Add tests for ticket class availability and cancellation.
- [ ] Add tests for optional Google Maps URL validation.
- [ ] Run tests, review changes, commit and push the backend improvements
    module.

### Frontend

- [ ] Replace USD currency display with INR (₹) throughout the
    application.
- [ ] Remove booking functionality from admin pages.
- [ ] Hide booking actions and booking navigation for admin accounts.
- [ ] Add ticket class management to the existing admin event creation
    form.
- [ ] Allow admins to add between 1 and 10 ticket classes.
- [ ] Provide inputs for ticket class name, price and available seats.
- [ ] Allow admins to update and remove ticket classes.
- [ ] Display available ticket classes on event details.
- [ ] Allow users to select a ticket class before booking.
- [ ] Display the selected ticket class and its price during booking.
- [ ] Add an optional Google Maps URL field to the admin event form.
- [ ] Display the venue as a clickable link when a map URL is available.
- [ ] Open the map link in Google Maps or the user's browser.
- [ ] Hide the map link when no URL is configured.
- [ ] Add a GST percentage field to the admin event form.
- [ ] Display base amount, GST amount and final payable amount during
    booking.
- [ ] Display the pricing breakdown in booking confirmation and booking
    history.
- [ ] Ensure all monetary values are displayed in INR.
- [ ] Test admin and user navigation and booking restrictions.
- [ ] Test ticket class creation, editing, removal and selection.
- [ ] Test GST pricing breakdown and validation.
- [ ] Test optional Google Maps link behaviour.
- [ ] Run tests, review changes, commit and push the frontend
    improvements module.

## 11. Event image upload and management

### Backend

- [ ] Implement local image storage for event images.
- [ ] Define a consistent directory structure for storing event images.
- [ ] Generate unique filenames to prevent filename collisions.
- [ ] Validate uploaded image file types.
- [ ] Validate maximum image file size.
- [ ] Store image paths/references in the database.
- [ ] Support a maximum of 3 images per event.
- [ ] Treat the first uploaded image as the primary event image.
- [ ] Implement image upload during event creation.
- [ ] Implement an API to upload images to an existing event.
- [ ] Implement an API to remove an existing event image.
- [ ] Support replacing an event image.
- [ ] Handle primary image selection when an image is removed or
    replaced.
- [ ] Ensure event deletion also handles its stored images.
- [ ] Restrict image upload and removal to authorized admins.
- [ ] Exclude image data and image references from event list/search API
    responses.
- [ ] Create a separate API to retrieve images for a specific event.
- [ ] Support retrieving the primary image separately if required.
- [ ] Return appropriate image URLs or paths from image retrieval APIs.
- [ ] Add tests for image upload during event creation.
- [ ] Add tests for uploading images to existing events.
- [ ] Add tests for the maximum 3-image limit.
- [ ] Add tests for invalid image formats and oversized files.
- [ ] Add tests for image removal, replacement and primary image
    handling.
- [ ] Add tests for image cleanup when an event is deleted.
- [ ] Verify that event list/search APIs do not return image data.
- [ ] Run tests, review changes, commit and push the backend image
    management module.

### Frontend

- [ ] Add image upload controls to the existing event creation form.
- [ ] Display image previews before submitting the event.
- [ ] Allow admins to upload a maximum of 3 images.
- [ ] Clearly identify the primary image.
- [ ] Add image management to the existing event update form.
- [ ] Allow admins to remove and replace uploaded images.
- [ ] Display event images in the event details/booking card.
- [ ] Display one image at a time.
- [ ] Implement sliding animation between event images.
- [ ] Add image navigation controls or indicators.
- [ ] Fetch event images using the separate image retrieval API.
- [ ] Avoid fetching images through event list/search APIs.
- [ ] Handle image loading and failure states.
- [ ] Test image preview and upload.
- [ ] Test the 3-image limit.
- [ ] Test image removal and replacement.
- [ ] Test primary image display.
- [ ] Test image carousel navigation and sliding animation.
- [ ] Run tests, review changes, commit and push the frontend image
    management module.

## 12. Downloadable booking ticket

### Backend

- [ ] Define the data structure required for a downloadable ticket.
- [ ] Include relevant event metadata in the ticket data.
- [ ] Include booking reference/ID.
- [ ] Include booking date and time.
- [ ] Include selected ticket class and ticket quantity.
- [ ] Include the booking pricing breakdown, including GST.
- [ ] Include the primary event image reference.
- [ ] Select and integrate a QR code generation library.
- [ ] Define the QR code payload containing relevant event and booking
    metadata.
- [ ] Avoid including unnecessary sensitive user information in the QR
    code.
- [ ] Implement QR code generation for a booking.
- [ ] Create an authenticated ticket download endpoint.
- [ ] Verify booking ownership before allowing ticket downloads.
- [ ] Retrieve the required booking and event metadata.
- [ ] Retrieve the primary event image.
- [ ] Generate the QR code for the booking.
- [ ] Ensure one booking download generates one ticket image regardless
    of the number of tickets booked.
- [ ] Add tests for ticket data generation.
- [ ] Add tests for QR code payload correctness.
- [ ] Add tests for ticket download authorization.
- [ ] Add tests for bookings containing multiple tickets.
- [ ] Run tests, review changes, commit and push the backend ticket
    download module.

### Frontend

- [ ] Add a Download Ticket button to the My Bookings page.
- [ ] Call the ticket download API when the user clicks the button.
- [ ] Generate/download one ticket image per booking.
- [ ] Ensure a booking of 10 tickets still downloads only one image.
- [ ] Design a readable downloadable ticket layout.
- [ ] Display event metadata on the ticket.
- [ ] Display booking metadata and booking reference.
- [ ] Display selected ticket class and quantity.
- [ ] Display the primary event image.
- [ ] Display the generated QR code.
- [ ] Display the pricing breakdown, including GST.
- [ ] Ensure text and QR code remain readable in the downloaded image.
- [ ] Ensure the downloaded ticket image has a consistent layout and
    suitable resolution.
- [ ] Test ticket download for a single-ticket booking.
- [ ] Test ticket download for a multi-ticket booking.
- [ ] Verify that only one image is downloaded per booking.
- [ ] Test QR code scanning and payload readability.
- [ ] Test unauthorized ticket download attempts.
- [ ] Test ticket image layout and readability.
- [ ] Run tests, review changes, commit and push the frontend ticket
    download module.

## 13. Final integration and regression testing

### Backend

- [ ] Verify all database migrations for ticket classes, GST and event
    images.
- [ ] Verify relationships between events, ticket classes, bookings and
    event images.
- [ ] Verify admin booking restrictions.
- [ ] Verify ticket class-specific seat availability.
- [ ] Verify booking and cancellation transactions.
- [ ] Verify GST calculations and booking snapshots.
- [ ] Verify optional Google Maps URL handling.
- [ ] Verify image upload, retrieval, removal and cleanup.
- [ ] Verify event list/search APIs do not return image data.
- [ ] Verify ticket download authorization.
- [ ] Verify QR code payload correctness.
- [ ] Run the complete backend test suite.
- [ ] Fix critical defects and add regression tests.

### Frontend

- [ ] Verify INR currency display throughout the application.
- [ ] Verify admin and user permissions across relevant pages.
- [ ] Verify ticket class creation and selection.
- [ ] Verify ticket class-specific booking and cancellation.
- [ ] Verify GST pricing breakdown in booking flows.
- [ ] Verify optional Google Maps venue navigation.
- [ ] Verify event image upload and removal.
- [ ] Verify primary image selection and carousel behaviour.
- [ ] Verify downloadable ticket generation.
- [ ] Verify QR code visibility and readability.
- [ ] Verify that multiple-ticket bookings download only one ticket
    image.
- [ ] Run the complete frontend test suite.
- [ ] Test the complete admin and user workflows.
- [ ] Check responsive layouts.
- [ ] Fix critical defects and add regression tests.

## 14. End-to-end verification and quality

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

## 15. Documentation and submission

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
