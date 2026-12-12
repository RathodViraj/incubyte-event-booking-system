# Assessment Development Journey

## 1. Understanding the assessment

When I receive an assessment, I start by reading it carefully. My first
goal is to understand the core requirements, what the assessment is
actually asking me to build, and what the expected product should do.

After that, I upload the assessment to ChatGPT and ask it to help me
create a to-do list. The purpose is to divide the full assessment into
smaller modules that I can implement and deliver one by one.

I use ChatGPT for this planning because I use it regularly to discuss my
technical thinking. Through those conversations, it has a better
understanding of my technical knowledge, the technologies I am
comfortable with, and my preferences. That context makes it useful when
turning an assessment into an implementation plan.

Before starting development, I also choose the technology stack.

## 2. Choosing the technology stack

I primarily code in Go, but Go was not available as an option for this
assessment. During my last internship, I worked with JavaScript,
Next.js, and MySQL, so I decided to use a stack based on technologies I
had already worked with while also choosing tools I was comfortable
using.

The stack I selected was:

-   **Backend:** Express.js with Node.js
-   **Frontend:** React with TypeScript
-   **Database:** PostgreSQL, which I regularly use across many of my
    projects
-   **Redis:** Used to store blacklisted tokens / JWT-related token data

## 3. Breaking the assessment into modules

The first to-do list covered the requirements mentioned in the
assignment. ChatGPT helped me divide the work into the following
modules:

1.  **Project setup:** Set up the project and Git repository.
2.  **Backend foundation:** Set up the backend. I chose a backend-first
    approach and followed Test-Driven Development (TDD), starting by
    creating the foundation for backend development.
3.  **Authentication:** Add two endpoints:
    -   Member registration, available only to members.
    -   Login for both members and admins.
4.  **Event creation:** Implement the event creation functionality.
5.  **Booking:** Implement the booking functionality.
6.  **Cancellation:** Implement the cancellation functionality.

I worked through the modules one by one rather than trying to build the
entire application at once.

## 4. Backend-first development with TDD

I chose to build the backend first and follow TDD.

Before starting each module, I check whether it requires a database
schema change. If a schema change is needed, I include it in the
module's to-do list.

My TDD workflow is to first write a test that expresses the required
behaviour or constraint. The test should fail initially. I then
implement the required change, including updating the database schema
when necessary, and run the test again. Once the implementation
satisfies the test, I continue with the next requirement.

This gives me a module-by-module development process in which
requirements are checked through tests as I build.

## 5. Building the frontend

After implementing most of the requirements in the assessment, I moved
on to the frontend.

I specifically asked AI to help create a unique user interface because I
wanted the product's UI to stand out in the competition. I built the
frontend over the next three modules.

Once I had a working prototype, I started adding further features and
improvements.

## 6. Features added after the initial implementation

After the core application was working, I added features that extended
the original functionality:

-   **GST calculation:** Added GST calculation and the ability to
    configure GST manually.
-   **Event images:** Added image upload when creating an event, with
    the ability to upload or remove images later.
-   **Ticket download:** Added the ability to download tickets.

After delivering the initial version, I also made smaller changes and
added further modules.

### Staff user and attendance scanning

I added a staff user type that can scan tickets and mark attendance.

### Ticket splitting

The last major feature I added was ticket splitting. It allows a user to
split tickets and share them with another user through their email
address.

I consider this a useful differentiating feature because it is not
something every event-booking product offers.

## 7. Final improvements and authentication updates

Towards the end, I made additional UI improvements and worked on
authentication-related functionality, including:

-   Refresh tokens
-   Token shareability
-   Token blacklisting

Token blacklisting was the final authentication-related addition.

## 8. How I used AI tools during development

I used two AI tools for different parts of the process:

-   **ChatGPT:** I used it to understand the assessment, discuss
    technical decisions, break the requirements into modules, and create
    a to-do list for each module.
-   **Antigravity:** I used it as the coding agent to implement the
    assessment.

I provided the coding agent with three important inputs:

1.  The assessment PDF shared by Incubyte.
2.  An `instruction.md` file containing instructions for how the project
    should be built.
3.  The to-do list for the current module.

Together, these files gave the coding agent the assessment requirements,
the product context, the implementation instructions, and the specific
work to complete. They also instructed it to follow TDD and SOLID
principles.

I used ChatGPT to prepare the module-specific to-do lists and
Antigravity to carry out the implementation based on those instructions.

## 9. Reviewing and validating the AI-generated work

I did not simply accept everything the coding agent produced. I kept
reviewing the implementation and testing the application as development
progressed.

When I found a missing requirement or an implementation mistake, I
pointed it out and asked the agent to address it.

For example:

-   I noticed that pagination was missing and raised it as an issue.
-   I noticed that there was no maximum limit on the number of tickets a
    user could buy and asked for that to be handled.
-   During the final review, I identified that refresh-token
    blacklisting was missing.

This review process was important because generating code was only one
part of the work. I still had to check whether the implementation
actually met the requirements and behaved as expected.

## 10. Overall approach

My overall process was:

1.  Read and understand the assessment.
2.  Use ChatGPT to break the requirements into smaller modules.
3.  Choose a suitable technology stack.
4.  Set up the Git repository and project foundation.
5.  Build the backend first, following TDD.
6.  Implement the modules one by one.
7.  Build the frontend and focus on creating a distinctive UI.
8.  Add further features after the initial working prototype.
9.  Review, test, and identify gaps in the AI-generated implementation.
10. Make final UI, functionality, and authentication improvements.

The main idea behind my approach was to use AI as part of the
development workflow without giving up responsibility for the
engineering decisions and quality of the result. ChatGPT helped me plan
the work, Antigravity helped me implement it, and I continued reviewing
and testing the application throughout the process.
