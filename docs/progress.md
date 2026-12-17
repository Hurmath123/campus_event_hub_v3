# Campus Event Hub Progress

## Completed
- Public: landing page, discovery with search/category/time filters, event details, calendar, Google Calendar link
- Student: sign up/login, profile + password, register/cancel with capacity, deadline and duplicate checks, history, ratings
- Staff: create/edit own events, draft -> submit -> approve/reject workflow, participants + CSV
- Admin: analytics, event CRUD, approvals with reasons, categories, users (create staff, enable/disable, roles), registrations + CSV
- Security: JWT + bcrypt, role checks on every API route, staff ownership enforced in SQL
- Design: black / white / electric yellow system, dark + light themes (saved in localStorage)
- Poster upload + image link diagnostics

## Not implemented (future work)
- Email notifications and reminders
- QR code attendance and certificates (attendance data does not exist, so past registered events are shown as "Completed")
- Pagination for very large lists
- Deployment
