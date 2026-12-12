### Prompt 1
Read `instruction.md` and `Todo.md` completely before doing anything.

We are starting with Module 1: Repository and Project Foundation.

Your current task is ONLY to:
1. Initialize the Node.js + TypeScript + Express backend.
2. Initialize the React + TypeScript + Vite frontend.
3. Configure Tailwind CSS.
4. Configure ESLint and Prettier.
5. Set up Jest and Supertest for backend testing.
6. Configure PostgreSQL and Prisma.
7. Add environment variable examples and `.gitignore`.
8. Create a basic health-check endpoint.
9. Verify that backend and frontend start successfully.
10. Update Todo.md by checking only genuinely completed tasks.

Follow TDD wherever applicable. Do not start authentication, event management or booking implementation yet.

Explain the purpose of dependencies and configuration files as you create them.
Once the foundation is verified, show me the commands and results needed to verify it. Do not commit or push until I review and approve thecompleted   module.

Github url: https://github.com/RathodViraj/incubyte-event-booking-system.git    

### Prompt 2
Ok we are gonna use neon so update the env file according 
    Also one more change we are gonna use over custome error codes here so also update that in instruction file

### Prompt 3
Complete remaning tasks from phase one tasks from Docs/todo.md then commit it and push it on git before commit ask me first is ready to push or not

### Prompt 4
So i've added schema.sql file in same prisma folder in backend also added the backend url 
First add one safty condition IF Not exits in the schmea and second migrate it to the prisma database 

### Prompt 5
ok finsh the all the task of phase one and phase two and then push it on the git

### Prompt 6
Ok so let's know move to the next module module number 3. Complete all the task make sure you update the todo.md file at the end 
Follow all the instrution mentioned in docs folder 
Follow TDD and SOLID Principle while coding 
Define custom error code to send. I have pasted bellow one example from my previous project you can look at into it

Error Code Convention

```    
1xxxx  — Common / General errors
2xxxx  — Authentication & Authorization
3xxxx  — Employee / HR service errors       (payroll domain)
4xxxx  — Admin service errors
5xxxx  — Payroll / Salary processing errors
6xxxx  — File / Document errors
7xxxx  — Report / Export errors
8xxxx  — [add more domains as needed]
```    

ERRORS catalog — every error pre-defined as a named constant

``` typescript    
export const ERRORS = {
    // Common (1xxxx)
    DATABASE_ERROR:          new RequestError("Database operation failed",          10001, 500),
    INVALID_REQUEST_BODY:    new RequestError("Invalid request body",               10002, 400),
    INVALID_QUERY_PARAMETER: new RequestError("Invalid query parameters",           10003, 400),
    UNHANDLED_ERROR:         new RequestError("An unexpected error occurred",       10004, 500),
    INTERNAL_SERVER_ERROR:   new RequestError("Internal server error",              10005, 500),
    ROUTE_NOT_FOUND:         new RequestError("Route not found",                    10006, 404),
    INVALID_PARAMS:          new RequestError("Invalid parameters",                 10007, 400),
    VALIDATION_ERROR:        new RequestError("Validation failed",                  10008, 422),
    RESOURCE_NOT_FOUND:      new RequestError("Resource not found",                 10009, 404),
    DUPLICATE_RESOURCE:      new RequestError("Resource already exists",            10010, 409),

    // Auth (2xxxx)
    NO_TOKEN_PROVIDED:       new RequestError("No authentication token provided",   20001, 401),
    INVALID_AUTH_TOKEN:      new RequestError("Invalid authentication token",       20002, 401),
    TOKEN_EXPIRED:           new RequestError("Authentication token has expired",   20003, 401),
    INVALID_REFRESH_TOKEN:   new RequestError("Invalid refresh token",             20004, 401),
    UNAUTHORIZED:            new RequestError("Unauthorized access",               20005, 401),
    FORBIDDEN:               new RequestError("Access forbidden",                  20006, 403),
    ADMIN_ONLY_ROUTE:        new RequestError("Admin access required",             20007, 403),
    JWT_SECRET_NOT_CONFIGURED: new RequestError("JWT configuration error",         20008, 500),
    INSUFFICIENT_PERMISSIONS: new RequestError("Insufficient permissions",         20009, 403),

    // Add domain-specific errors below following the numbering convention
};

export function isRequestError(error: any): error is RequestError {
    return error instanceof RequestError;
}

export function handleUnknownError(error: any): RequestError {
    if (isRequestError(error)) return error;
    console.error('Unknown error:', error);
    return ERRORS.UNHANDLED_ERROR;
}
```    

Rules:
- Every new error type gets added to the `ERRORS` object with a descriptive name
- Never use `new RequestError(...)` inline — always add it to `ERRORS` first and reference it
- Never use generic error codes like `500` or `400` in application code — always use a named `ERRORS.X`

### Prompt 6
Test Suites: 1 failed, 4 passed, 5 total
Tests:       1 failed, 29 passed, 30 total
Snapshots:   0 total
Time:        115.49 s, estimated 125 s
Ran all test suites.
Jest did not exit one second after the test run has completed.
 
'This usually means that there are asynchronous operations that weren't stopped in your tests. Consider running Jest with `--detectOpenHandles`to troubleshoot this issue.

The one test case was here: 
FAIL tests/integration/database.constraints.test.ts (112.93 s)
● Database schema models and PostgreSQL constraints › Booking model, relationships, and deletion safety › rejects zero or negative ticketquantities via CHECK constraint
 
thrown: "Exceeded timeout of 40000 ms for a test.
Add a timeout value to this test to increase the timeout, if this is a long-running test. See https://jestjs.io/docs/api#testname-fn-timeout."

also there some async operation were not stopped so please look into both this issues

### Prompt 7
so in 60 sec still got timeout so i've increased it to 80 sec and all pased so i've pushed phase 3 on git 
Now let's start building moudule four 
Let's start with registration path build regirstration backend following TDD and SOLID and other instructions given to you 

### Prompt 8
Don't push yet now complete module four then i'll review it

### Prompt 9
There was one test case failed due to timeout was passed when i run my terminal i ran mutiple time 
Now add one CI pipeline here using Git Action and then i'll push  

### Prompt 10
one test cases geting timeout always investegate that test case and path 
Find out is there issue in test case or code or neon db server