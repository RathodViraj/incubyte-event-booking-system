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

## 11. Existing improvements and GST calculation

### Backend

- [x] Update monetary value handling to consistently use INR.
- [x] Ensure monetary calculations use decimal-safe types.
- [x] Prevent admin accounts from booking tickets.
- [x] Enforce admin booking restrictions at the backend API/service level.
- [x] Add tests to verify that admin accounts cannot create bookings.
- [x] Introduce ticket classes for events.
- [x] Allow a minimum of 1 and maximum of 10 ticket classes per event.
- [x] Define ticket class fields, including class name, ticket price and
    available seats.
- [x] Validate ticket class names, prices and available seat quantities.
- [x] Maintain seat availability separately for each ticket class.
- [x] Update booking logic to accept a selected ticket class.
- [x] Update cancellation logic to restore seats to the correct ticket
    class.
- [x] Add database constraints and validation for ticket class limits.
- [x] Add an optional Google Maps URL field to events.
- [x] Validate the optional Google Maps URL.
- [x] Allow the venue map link to be added, updated or removed when
    updating an event.
- [x] Return the map URL in event details API responses.
- [x] Add a manually configurable GST rate to events.
- [x] Allow admins to configure the GST percentage during event
    creation and update.
- [x] Validate GST rate input.
- [x] Implement a reusable pricing calculation service.
- [x] Calculate base amount, GST amount and final payable amount.
- [x] Calculate GST using the selected ticket class price and booking
    quantity.
- [x] Store the GST rate and calculated amounts as a booking snapshot.
- [x] Ensure existing bookings retain their original GST calculation
    when an event's GST rate changes.
- [x] Return the complete pricing breakdown in booking API responses.
- [x] Ensure GST calculation, booking creation and seat deduction happen
    within the same database transaction.
- [x] Add tests for different GST rates and ticket quantities.
- [x] Add tests for decimal precision and rounding.
- [x] Add tests for GST snapshot behaviour after an event's GST rate
    changes.
- [x] Add tests for ticket class availability and cancellation.
- [x] Add tests for optional Google Maps URL validation.
- [x] Run tests, review changes, commit and push the backend improvements
    module.

### Frontend

- [x] Replace USD currency display with INR (₹) throughout the
    application.
- [x] Remove booking functionality from admin pages.
- [x] Hide booking actions and booking navigation for admin accounts.
- [x] Add ticket class management to the existing admin event creation
    form.
- [x] Allow admins to add between 1 and 10 ticket classes.
- [x] Provide inputs for ticket class name, price and available seats.
- [x] Allow admins to update and remove ticket classes.
- [x] Display available ticket classes on event details.
- [x] Allow users to select a ticket class before booking.
- [x] Display the selected ticket class and its price during booking.
- [x] Add an optional Google Maps URL field to the admin event form.
- [x] Display the venue as a clickable link when a map URL is available.
- [x] Open the map link in Google Maps or the user's browser.
- [x] Hide the map link when no URL is configured.
- [x] Add a GST percentage field to the admin event form.
- [x] Display base amount, GST amount and final payable amount during
    booking.
- [x] Display the pricing breakdown in booking confirmation and booking
    history.
- [x] Ensure all monetary values are displayed in INR.
- [x] Test admin and user navigation and booking restrictions.
- [x] Test ticket class creation, editing, removal and selection.
- [x] Test GST pricing breakdown and validation.
- [x] Test optional Google Maps link behaviour.
- [x] Run tests, review changes, commit and push the frontend
    improvements module.

## 12. Event image upload and management

### Backend

- [x] Implement local image storage for event images.
- [x] Define a consistent directory structure for storing event images.
- [x] Generate unique filenames to prevent filename collisions.
- [x] Validate uploaded image file types.
- [x] Validate maximum image file size.
- [x] Store image paths/references in the database.
- [x] Support a maximum of 3 images per event.
- [x] Support 10 MB max size limit 
- [x] Treat the first uploaded image as the primary event image.
- [x] Implement image upload during event creation.
- [x] Implement an API to upload images to an existing event.
- [x] Implement an API to remove an existing event image.
- [x] Support replacing an event image.
- [x] Handle primary image selection when an image is removed or
    replaced.
- [x] Ensure event deletion also handles its stored images.
- [x] Restrict image upload and removal to authorized admins.
- [x] Exclude image data and image references from event list/search API
    responses.
- [x] Create a separate API to retrieve images for a specific event.
- [x] Support retrieving the primary image separately if required.
- [x] Return appropriate image URLs or paths from image retrieval APIs.
- [x] Add tests for image upload during event creation.
- [x] Add tests for uploading images to existing events.
- [x] Add tests for the maximum 3-image limit.
- [x] Add tests for invalid image formats and oversized files.
- [x] Add tests for image removal, replacement and primary image
    handling.
- [x] Add tests for image cleanup when an event is deleted.
- [x] Verify that event list/search APIs do not return image data.
- [x] Run tests, review changes, commit and push the backend image
    management module.

### Frontend

- [x] Add image upload controls to the existing event creation form.
- [x] Display image previews before submitting the event.
- [x] Allow admins to upload a maximum of 3 images.
- [x] Clearly identify the primary image.
- [x] Add image management to the existing event update form.
- [x] Allow admins to remove and replace uploaded images.
- [x] Display event images in the event details/booking card.
- [x] Display one image at a time.
- [x] Implement sliding animation between event images.
- [x] Add image navigation controls or indicators.
- [x] Fetch event images using the separate image retrieval API.
- [x] Avoid fetching images through event list/search APIs.
- [x] Handle image loading and failure states.
- [x] Test image preview and upload.
- [x] Test the 3-image limit.
- [x] Test image removal and replacement.
- [x] Test primary image display.
- [x] Test image carousel navigation and sliding animation.
- [x] Run tests, review changes, commit and push the frontend image
    management module.

## 13. Downloadable booking ticket

### Backend

- [x] Define the data structure required for a downloadable ticket.
- [x] Include relevant event metadata in the ticket data.
- [x] Include booking reference/ID.
- [x] Include booking date and time.
- [x] Include selected ticket class and ticket quantity.
- [x] Include the booking pricing breakdown, including GST.
- [x] Include the primary event image reference.
- [x] Select and integrate a QR code generation library.
- [x] Define the QR code payload containing relevant event and booking
    metadata.
- [x] Avoid including unnecessary sensitive user information in the QR
    code.
- [x] Implement QR code generation for a booking.
- [x] Create an authenticated ticket download endpoint.
- [x] Verify booking ownership before allowing ticket downloads.
- [x] Retrieve the required booking and event metadata.
- [x] Retrieve the primary event image.
- [x] Generate the QR code for the booking.
- [x] Ensure one booking download generates one ticket image regardless
    of the number of tickets booked.
- [x] Add tests for ticket data generation.
- [x] Add tests for QR code payload correctness.
- [x] Add tests for ticket download authorization.
- [x] Add tests for bookings containing multiple tickets.
- [x] Run tests, review changes, commit and push the backend ticket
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

## 14. Event Description, Hype System and Booking Popularity Indicators

### Backend

- [ ] Add an optional description field to events.
- [ ] Enforce a maximum description length of 500 characters.
- [ ] Validate description length during event creation and update.
- [ ] Implement an API endpoint to hype an event.
- [ ] Allow each authenticated user to hype a particular event only once.
- [ ] Prevent duplicate hype submissions from the same user.
- [ ] Store event hype records with user and event references.
- [ ] Add appropriate database constraints to enforce one hype per user per event.
- [ ] Return the total hype count in event details API responses.
- [ ] Add support for sorting events by most hyped.
- [ ] Support the following hype ranking intervals:
  - Last 24 hours.
  - Last 3 days.
  - Last 7 days.
- [ ] Calculate hype rankings using hype records created within the selected interval.
- [ ] Exclude hype records older than the selected interval from that ranking.
- [ ] Ensure users cannot hype past events if that is not allowed by the event booking rules.
- [ ] Calculate overall event booking percentage using all ticket classes combined.
- [ ] Calculate total booked tickets across all ticket classes.
- [ ] Calculate total ticket capacity across all ticket classes.
- [ ] Use the formula: `(Total booked tickets / Total ticket capacity) * 100`.
- [ ] Return the overall booking percentage in event details API responses.
- [ ] Ensure the booking percentage is updated correctly after booking and cancellation.
- [ ] Add tests for description validation and the 500-character limit.
- [ ] Add tests for duplicate hype prevention.
- [ ] Add tests for hype ranking across all three intervals.
- [ ] Add tests for overall booking percentage across multiple ticket classes.
- [ ] Add tests to verify booking percentage changes after booking and cancellation.
- [ ] Run tests, review changes, commit and push the backend module.

### Frontend

- [ ] Add an optional description field to the admin event creation form.
- [ ] Add description editing to the event update form.
- [ ] Display a character counter (0/500) while entering the description.
- [ ] Display the event description on the event details/booking card.
- [ ] Add a Hype button to event cards/details.
- [ ] Display the total hype count alongside the Hype button.
- [ ] Allow users to hype an event only once.
- [ ] Change the Hype button state after successful submission (e.g. "Hyp​ed").
- [ ] Disable the Hype button after the user has hyped the event.
- [ ] Show an appropriate message if the user tries to hype an event again.
- [ ] An user can only see own past hyped events
- [ ] Prevent an user to fetch another user hyped events
- [ ] Add a "Most Hyped" sorting/filter option to the event listing.
- [ ] Allow users to select the hype ranking interval:
  - Last 24 hours.
  - Last 3 days.
  - Last 7 days.
- [ ] Display events according to the selected hype interval.
- [ ] Display the overall booking percentage on event cards/details.
- [ ] Update the booking button appearance based on overall booking percentage across all ticket classes.
- [ ] When booking reaches 50% capacity:
  - Show message: **"Half the tickets are already booked!"**
  - Change the booking button color to **Amber/Orange**.
- [ ] When booking reaches 90% capacity:
  - Show message: **"Almost sold out! Book now."**
  - Change the booking button color to **Red**.
- [ ] Keep the normal booking button appearance when booking is below 50%.
- [ ] Ensure the 90% state takes priority over the 50% state.
- [ ] Ensure the booking percentage and button state update after booking or cancellation.
- [ ] Display the booking percentage consistently regardless of the selected ticket class.
- [ ] Test description input and character counter.
- [ ] Test hype button states and duplicate submission handling.
- [ ] Test Most Hyped filtering and all three time intervals.
- [ ] Test booking percentage display across multiple ticket classes.
- [ ] Test the 50% and 90% booking indicators and their colors.
- [ ] Run tests, review changes, commit and push the frontend module.

## 15. Event Staff, Ticket Check-In, Feedback and Customer Support

### Backend

#### 1. Event Staff Role and Authorization

- [ ] Introduce a new user role: `event_staff`.
- [ ] Allow admins to create and manage Event Staff accounts.
- [ ] Associate Event Staff accounts with the events they are authorized to manage.
- [ ] Restrict Event Staff access to assigned events only.
- [ ] Prevent Event Staff from accessing admin-only functionality.
- [ ] Prevent Event Staff from booking tickets or managing event details.
- [ ] Implement role-based authorization for Event Staff APIs.
- [ ] Add tests for Event Staff permissions and access restrictions.

#### 2. QR Code Scanning and Ticket Check-In

- [ ] Implement an authenticated API to verify a ticket using its QR code.
- [ ] Validate the QR payload and retrieve the associated booking.
- [ ] Verify that the booking exists and is confirmed.
- [ ] Verify that the ticket belongs to the event assigned to the Event Staff member.
- [ ] Prevent check-in for cancelled bookings.
- [ ] Prevent duplicate check-ins.
- [ ] Introduce a ticket check-in status (e.g. `not_checked_in`, `checked_in`).
- [ ] Store check-in timestamp and the Event Staff member who performed the check-in.
- [ ] Ensure check-in updates are atomic to prevent concurrent duplicate check-ins.
- [ ] Return appropriate responses for invalid, cancelled, already checked-in and valid tickets.
- [ ] Add tests for QR verification and all check-in scenarios.

#### 3. Attendee Feedback

- [ ] Allow users to submit feedback only after their booking has been checked in.
- [ ] Allow one feedback submission per booking.
- [ ] Add a 5-star rating field (1–5).
- [ ] Add an optional feedback note with a maximum length of 100 characters.
- [ ] Validate rating and note length on the backend.
- [ ] Associate feedback with the user, booking and event.
- [ ] Allow users to view only their own feedback.
- [ ] Allow users to view their feedback history.
- [ ] Allow admins to view feedback for all events.
- [ ] Provide event-wise feedback listing for admins.
- [ ] Calculate and return the average star rating for each event.
- [ ] Return the total number of feedback submissions alongside the average rating.
- [ ] Prevent users from viewing other users' feedback.
- [ ] Add tests for feedback eligibility, duplicate submissions, rating validation and access control.
- [ ] Add tests for average rating calculation.

#### 4. Customer Support

- [ ] Implement a customer support request/ticket system.
- [ ] Allow authenticated normal users to create support requests.
- [ ] Add a compulsory title field with a maximum length of 50 characters.
- [ ] Add a compulsory description field with a maximum length of 500 characters.
- [ ] Allow an optional document attachment.
- [ ] Restrict attachments to one document per support request.
- [ ] Enforce a maximum attachment size of 10 MB.
- [ ] Validate supported document formats and reject unsupported files.
- [ ] Store attachment references securely.
- [ ] Associate each support request with its submitting user.
- [ ] Add a support request status (e.g. `open`, `in_progress`, `resolved`).
- [ ] Allow users to view only their own support requests.
- [ ] Allow admins to view all support requests.
- [ ] Allow admins to update support request status.
- [ ] Ensure users cannot access another user's support request or attachment.
- [ ] Add tests for required fields, character limits and attachment validation.
- [ ] Add tests for support request ownership and admin access.

### Frontend

#### 1. Event Staff Interface

- [ ] Add Event Staff login and role-based navigation.
- [ ] Display only events assigned to the logged-in Event Staff member.
- [ ] Add a QR code scanner interface.
- [ ] Request camera permission before scanning.
- [ ] Scan ticket QR codes using the device camera.
- [ ] Send scanned QR data to the ticket verification API.
- [ ] Display attendee/event booking details after successful verification.
- [ ] Add a Check In action for valid tickets.
- [ ] Display a success message after successful check-in.
- [ ] Display appropriate messages for invalid, cancelled and already checked-in tickets.
- [ ] Prevent repeated check-in actions after success.
- [ ] Handle camera permission denial and scanning errors.
- [ ] Test QR scanning and check-in workflows.

#### 2. User Feedback Interface

- [ ] Add a feedback section to My Bookings.
- [ ] Show the feedback option only for eligible checked-in bookings.
- [ ] Add an interactive 5-star rating selector.
- [ ] Add an optional feedback note field.
- [ ] Display a character counter (0/100).
- [ ] Submit feedback to the backend.
- [ ] Prevent multiple feedback submissions for the same booking.
- [ ] Display submitted feedback in the user's booking/feedback history.
- [ ] Ensure users can see only their own feedback.
- [ ] Display appropriate success and validation messages.
- [ ] Test feedback submission and visibility.

#### 3. Admin Feedback Dashboard

- [ ] Add a feedback section to the admin dashboard.
- [ ] Display feedback for all events.
- [ ] Display event-wise average star ratings.
- [ ] Display the total number of feedback submissions.
- [ ] Display individual ratings and feedback notes.
- [ ] Display relevant event and booking information.
- [ ] Allow admins to filter feedback by event.
- [ ] Test feedback dashboard data and filtering.

#### 4. Customer Support Interface

- [ ] Add a Customer Support section for normal users.
- [ ] Add a support request submission form.
- [ ] Add a required title input with a 50-character limit.
- [ ] Add a required description input with a 500-character limit.
- [ ] Display character counters for both fields.
- [ ] Add an optional document upload control.
- [ ] Display the selected document name and size.
- [ ] Validate the 10 MB attachment limit before submission.
- [ ] Allow users to submit support requests.
- [ ] Add a My Support Requests page.
- [ ] Display the user's submitted requests and their current statuses.
- [ ] Allow users to view their own request details.

#### 5. Admin Customer Support Interface

- [ ] Add a Customer Support section to the admin dashboard.
- [ ] Display all submitted support requests.
- [ ] Display request title, description, submitting user and submission date.
- [ ] Allow admins to view/download attached documents.
- [ ] Allow admins to update request status.
- [ ] Display support request status clearly.
- [ ] Test support request listing, status updates and attachment access.

#### 6. Final Testing and Integration

- [ ] Run tests, review changes, commit and push the frontend module.

## 16. End-to-end verification and quality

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

## 17. Documentation and submission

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
