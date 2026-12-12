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

- [x] Add a Download Ticket button to the My Bookings page.
- [x] Call the ticket download API when the user clicks the button.
- [x] Generate/download one ticket image per booking.
- [x] Ensure a booking of 10 tickets still downloads only one image.
- [x] Design a readable downloadable ticket layout.
- [x] Display event metadata on the ticket.
- [x] Display booking metadata and booking reference.
- [x] Display selected ticket class and quantity.
- [x] Display the primary event image.
- [x] Display the generated QR code.
- [x] Display the pricing breakdown, including GST.
- [x] Ensure text and QR code remain readable in the downloaded image.
- [x] Ensure the downloaded ticket image has a consistent layout and
    suitable resolution.
- [x] Test ticket download for a single-ticket booking.
- [x] Test ticket download for a multi-ticket booking.
- [x] Verify that only one image is downloaded per booking.
- [x] Test QR code scanning and payload readability.
- [x] Test unauthorized ticket download attempts.
- [x] Test ticket image layout and readability.
- [x] Run tests, review changes, commit and push the frontend ticket
    download module.

## 14. Event Description, Hype System and Booking Popularity Indicators

### Backend

- [x] Add an optional description field to events.
- [x] Enforce a maximum description length of 500 characters.
- [x] Validate description length during event creation and update.
- [x] Implement an API endpoint to hype an event.
- [x] Allow each authenticated user to hype a particular event only once.
- [x] Prevent duplicate hype submissions from the same user.
- [x] Store event hype records with user and event references.
- [x] Add appropriate database constraints to enforce one hype per user per event.
- [x] Return the total hype count in event details API responses.
- [x] Add support for sorting events by most hyped.
- [x] Support the following hype ranking intervals:
  - Last 24 hours.
  - Last 3 days.
  - Last 7 days.
- [x] Calculate hype rankings using hype records created within the selected interval.
- [x] Exclude hype records older than the selected interval from that ranking.
- [x] Ensure users cannot hype past events if that is not allowed by the event booking rules.
- [x] Calculate overall event booking percentage using all ticket classes combined.
- [x] Calculate total booked tickets across all ticket classes.
- [x] Calculate total ticket capacity across all ticket classes.
- [x] Use the formula: `(Total booked tickets / Total ticket capacity) * 100`.
- [x] Return the overall booking percentage in event details API responses.
- [x] Ensure the booking percentage is updated correctly after booking and cancellation.
- [x] Add tests for description validation and the 500-character limit.
- [x] Add tests for duplicate hype prevention.
- [x] Add tests for hype ranking across all three intervals.
- [x] Add tests for overall booking percentage across multiple ticket classes.
- [x] Add tests to verify booking percentage changes after booking and cancellation.
- [x] Run tests, review changes, commit and push the backend module.

### Frontend

- [x] Add an optional description field to the admin event creation form.
- [x] Add description editing to the event update form.
- [x] Display a character counter (0/500) while entering the description.
- [x] Display the event description on the event details/booking card.
- [x] Add a Hype button to event cards/details.
- [x] Display the total hype count alongside the Hype button.
- [x] Allow users to hype an event only once.
- [x] Change the Hype button state after successful submission (e.g. "Hyped").
- [x] Disable the Hype button after the user has hyped the event.
- [x] Show an appropriate message if the user tries to hype an event again.
- [x] An user can only see own past hyped events
- [x] Prevent an user to fetch another user hyped events
- [x] Add a "Most Hyped" sorting/filter option to the event listing.
- [x] Allow users to select the hype ranking interval:
  - Last 24 hours.
  - Last 3 days.
  - Last 7 days.
- [x] Display events according to the selected hype interval.
- [x] Display the overall booking percentage on event cards/details.
- [x] Update the booking button appearance based on overall booking percentage across all ticket classes.
- [x] When booking reaches 50% capacity:
  - Show message: **"Half the tickets are already booked!"**
  - Change the booking button color to **Amber/Orange**.
- [x] When booking reaches 90% capacity:
  - Show message: **"Almost sold out! Book now."**
  - Change the booking button color to **Red**.
- [x] Keep the normal booking button appearance when booking is below 50%.
- [x] Ensure the 90% state takes priority over the 50% state.
- [x] Ensure the booking percentage and button state update after booking or cancellation.
- [x] Display the booking percentage consistently regardless of the selected ticket class.
- [x] Test description input and character counter.
- [x] Test hype button states and duplicate submission handling.
- [x] Test Most Hyped filtering and all three time intervals.
- [x] Test booking percentage display across multiple ticket classes.
- [x] Test the 50% and 90% booking indicators and their colors.
- [x] Run tests, review changes, commit and push the frontend module.

## 15. Event Staff, Ticket Check-In

### Backend

#### 1. Event Staff Role and Authorization

- [x] Introduce a new user role: `event_staff`.
- [x] Allow admins to create and manage Event Staff accounts.
- [x] Associate Event Staff accounts with the events they are authorized to manage.
- [x] Restrict Event Staff access to assigned events only.
- [x] Prevent Event Staff from accessing admin-only functionality.
- [x] Prevent Event Staff from booking tickets or managing event details.
- [x] Implement role-based authorization for Event Staff APIs.
- [x] Add tests for Event Staff permissions and access restrictions.

#### 2. QR Code Scanning and Ticket Check-In

- [x] Implement an authenticated API to verify a ticket using its QR code.
- [x] Validate the QR payload and retrieve the associated booking.
- [x] Verify that the booking exists and is confirmed.
- [x] Verify that the ticket belongs to the event assigned to the Event Staff member.
- [x] Prevent check-in for cancelled bookings.
- [x] Prevent duplicate check-ins.
- [x] Introduce a ticket check-in status (e.g. `not_checked_in`, `checked_in`).
- [x] Store check-in timestamp and the Event Staff member who performed the check-in.
- [x] Ensure check-in updates are atomic to prevent concurrent duplicate check-ins.
- [x] Return appropriate responses for invalid, cancelled, already checked-in and valid tickets.
- [x] Add tests for QR verification and all check-in scenarios.

### Frontend

#### 1. Event Staff Interface

- [x] Add Event Staff login and role-based navigation.
- [x] Display only events assigned to the logged-in Event Staff member.
- [x] Add a QR code scanner interface.
- [x] Request camera permission before scanning.
- [x] Scan ticket QR codes using the device camera.
- [x] Send scanned QR data to the ticket verification API.
- [x] Display attendee/event booking details after successful verification.
- [x] Add a Check In action for valid tickets.
- [x] Display a success message after successful check-in.
- [x] Display appropriate messages for invalid, cancelled and already checked-in tickets.
- [x] Prevent repeated check-in actions after success.
- [x] Handle camera permission denial and scanning errors.
- [x] Test QR scanning and check-in workflows.

## 16. Ticket Splitting and Sharing

### Backend

#### 1. Database and Ticket Ownership

- [ ] Introduce individual ticket records associated with a booking.
- [ ] Each ticket should have a unique ticket ID.
- [ ] Associate each ticket with its current owner.
- [ ] Maintain the original booking reference for every ticket.
- [ ] Track the original booking owner and current ticket owner separately.
- [ ] Add ticket ownership transfer history.
- [ ] Store sender, recipient, transfer timestamp and transfer status.
- [ ] Define appropriate transfer statuses (e.g. `pending`, `accepted`, `rejected`, `cancelled`).
- [ ] Ensure ticket ownership cannot be duplicated or transferred to multiple users simultaneously.
- [ ] Ensure the sum of split tickets not greater than the purchased ticket count 
- [ ] Add appropriate database constraints and indexes.

#### 2. Ticket Splitting API

- [ ] Implement an authenticated API to split tickets from an existing booking.
- [ ] Allow users to select one or more tickets they want to share.
- [ ] Allow users to enter the recipient's email address.
- [ ] Validate that the recipient email belongs to an existing registered user.
- [ ] Prevent users from sharing tickets with themselves.
- [ ] Prevent users from splitting tickets they do not currently own.
- [ ] Prevent sharing cancelled, checked-in or otherwise ineligible tickets.
- [ ] Ensure the number of selected tickets does not exceed the available tickets owned by the sender.
- [ ] Create a ticket transfer record for each sharing operation.
- [ ] Ensure ticket ownership transfer is atomic.
- [ ] Define whether transfers require recipient acceptance; implement the selected transfer workflow.
- [ ] Prevent duplicate or conflicting transfer requests.
- [ ] Return appropriate responses for invalid recipients and ineligible tickets.

#### 3. Recipient Email Search and Suggestions

- [ ] Implement an API to search registered users by email.
- [ ] Support partial email matching while the user types.
- [ ] Return matching registered users.
- [ ] Limit search results to an appropriate number.
- [ ] Implement an API to retrieve the last 3 unique recipient emails to whom the current user has previously split tickets.
- [ ] Return suggestions based only on the authenticated user's own transfer history.
- [ ] Exclude the current user's own email from recipient results.
- [ ] Ensure users cannot retrieve another user's recipient history.

#### 4. Ticket Transfer History

- [ ] Implement an API to retrieve tickets received from other users.
- [ ] Implement an API to retrieve tickets shared with other users.
- [ ] Return sender and recipient information.
- [ ] Return event details, ticket class and transfer timestamp.
- [ ] Include transfer status.
- [ ] Ensure users can access only transfer records involving their own account.
- [ ] Preserve transfer history even after ownership changes.
- [ ] Add tests for ticket ownership, transfer history and access restrictions.

#### 5. Booking and QR Code Integration

- [ ] Update My Bookings API to return tickets grouped by current ownership.
- [ ] Ensure ticket splitting updates the sender's available ticket count.
- [ ] Ensure the recipient can see received tickets in My Bookings.
- [ ] Generate a unique QR code for each individually owned ticket.
- [ ] Ensure transferred tickets use the new owner's ticket identity/QR code.
- [ ] Invalidate the previous owner's QR code after a successful transfer.
- [ ] Ensure ticket check-in validates the current ticket owner and ticket status.
- [ ] Prevent the same ticket from being checked in more than once.
- [ ] Ensure splitting does not change the original booking's total payment or GST calculation.
- [ ] Add tests for QR code validity before and after transfer.
- [ ] Run tests, review changes, commit and push the backend module.

### Frontend

#### 1. Ticket Splitting Interface

- [ ] Add a Split Tickets action to eligible bookings in My Bookings.
- [ ] Display the tickets currently owned by the logged-in user.
- [ ] Allow users to select the tickets they want to split.
- [ ] Display the number of tickets selected.
- [ ] Add an email input for the recipient.
- [ ] Show matching registered user email suggestions while typing.
- [ ] Display the last 3 unique recipient emails from whom/with whom the user has previously split tickets (recipient emails from the user's previous sharing history).
- [ ] Allow users to select a suggested email.
- [ ] Display the selected recipient before confirming the transfer.
- [ ] Add a confirmation step before splitting tickets.
- [ ] Display success and failure messages.
- [ ] Update the sender's visible ticket count after a successful transfer.

#### 2. My Bookings — Received and Shared Tickets

- [ ] Display tickets received from other users in My Bookings.
- [ ] Clearly distinguish tickets purchased by the user from tickets received through sharing.
- [ ] Display who shared the ticket with the user.
- [ ] Display the original booking owner where relevant.
- [ ] Display tickets shared by the current user.
- [ ] Display the recipient's email for tickets shared with another user.
- [ ] Display transfer date and transfer status.
- [ ] Keep received tickets accessible even if the recipient did not purchase the original booking.
- [ ] Ensure the correct ticket QR code is displayed for the current owner.
- [ ] Test ticket visibility before and after splitting.

#### 3. Final Testing and Integration

- [ ] Test splitting one ticket from a multi-ticket booking.
- [ ] Test splitting multiple tickets from a booking.
- [ ] Test sharing with a valid registered email.
- [ ] Test invalid and unregistered email addresses.
- [ ] Test self-sharing prevention.
- [ ] Test the last 3 recipient email suggestions.
- [ ] Test partial email search and result selection.
- [ ] Test concurrent or duplicate transfer attempts.
- [ ] Test sender and recipient booking views.
- [ ] Test QR code validity after ticket transfer.
- [ ] Test check-in after ticket transfer.
- [ ] Test unauthorized access to transfer history.
- [ ] Verify original booking payment and GST values remain unchanged.
- [ ] Run the complete backend and frontend test suites.
- [ ] Update README and API documentation.
- [ ] Review changes, commit and push the completed module.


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
