# CodePoint Academy documentation

Living documentation for the school management system. It is part of the
codebase: any task that changes behaviour, structure, configuration, or
conventions must update the relevant page here (see `AGENTS.md`).

| Page | Covers |
| --- | --- |
| [architecture.md](./architecture.md) | Stack, route groups, request flow, and the layers a feature moves through |
| [local-development.md](./local-development.md) | Commands, local services, ports, and environment variables |
| [auth.md](./auth.md) | Invite-only accounts, roles, invitation and recovery emails |
| [notifications.md](./notifications.md) | The BullMQ notification pipeline and how to extend it |
| [payments.md](./payments.md) | Payment plan rows, fee math, due dates, and the enrollment flow |
| [attendance.md](./attendance.md) | Attendance data flow and the roster PDF export |
| [assignments.md](./assignments.md) | Assignment panels, submission review, scores, and deep links |
| [database.md](./database.md) | Migrations, schema conventions, RLS, and local vs remote |
| [conventions.md](./conventions.md) | File naming, API patterns, validation, and UI tokens |
| [test.md](./test.md) | Latest lint, Jest, and build results |

When a topic does not have a page yet, add one and link it in the table above
rather than growing an unrelated page.
