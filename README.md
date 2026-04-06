# Finance Backend

A simple Node.js + Express backend for user authentication and personal finance record management using SQLite.

## Tech Stack

- Node.js
- Express
- SQLite with `sqlite` and `sqlite3`
- `bcrypt` for password hashing
- `jsonwebtoken` for JWT authentication

## Project Structure

```text
.
|-- app.js
|-- db/
|   |-- db.js
|   `-- finance.db
|-- package.json
`-- README.md
```

## Setup

### Prerequisites

- Node.js
- npm

### Install dependencies

```bash
npm install
```

### Run the project

Start the server:

```bash
npm start
```

Run with auto-reload during development:

```bash
npm run dev
```

### Default behavior

- The server runs on port `3000`
- The SQLite database file is `db/finance.db`
- JWT tokens are signed with the hardcoded secret `"your-secret-key"`

## Database Tables

### `users`

- `id` - primary key
- `username` - username used for login
- `email` - user email
- `password` - hashed password
- `role` - role such as `Admin`, `Analyst`, or `viewer`

### `records`

- `id` - primary key
- `user_id` - linked user id
- `amount` - transaction amount
- `type` - `income` or `expense`
- `category` - transaction category
- `date` - transaction date
- `note` - optional note
- `is_deleted` - soft delete flag

## Authentication

Login returns a JWT token. Protected routes expect:

```http
Authorization: Bearer <jwt-token>
```

The token payload contains:

```json
{
  "user_id": 1,
  "role": "Admin"
}
```

## Roles and Access

- `Admin`: can create users, create records, delete records, restore records, view reports, and access all protected read flows allowed to admins
- `Analyst`: can read users, update their own records, use filters, and view dashboard/report endpoints
- `viewer`: can fetch their own records

## API Endpoints

### Auth

#### `POST /login/`

Request body:

```json
{
  "username": "alice",
  "password": "secret123"
}
```

Success response:

```json
{
  "jwtToken": "<token>"
}
```

### Users

#### `POST /users/`

Creates a user. Admin only.

Request body:

```json
{
  "userDetails": {
    "username": "alice",
    "email": "alice@example.com",
    "role": "Analyst",
    "password": "secret123"
  }
}
```

#### `GET /users/`

Returns all users. Allowed for `Admin` and `Analyst`.

### Records

#### `POST /records/`

Creates a record for the authenticated user. Admin only.

Request body:

```json
{
  "recordDetails": {
    "amount": 2500,
    "type": "income",
    "category": "salary",
    "date": "2026-04-06",
    "note": "Monthly salary"
  }
}
```

Validation currently checks:

- `amount`, `type`, `category`, and `date` are present
- `type` must be `income` or `expense`
- `amount` must be a positive number

#### `GET /records/`

Returns all non-deleted records for the logged-in user. Allowed for `Admin`, `Analyst`, and `viewer`.

#### `PUT /records/:id`

Updates a record. Allowed for `Admin` and `Analyst`, but the route also checks that the record belongs to the authenticated user.

Request body:

```json
{
  "amount": 1800,
  "type": "expense",
  "category": "rent",
  "date": "2026-04-06",
  "note": "April rent"
}
```

#### `DELETE /records/:id`

Soft deletes a record by setting `is_deleted = 1`. Admin only.

#### `PUT /records/restore/:id/`

Restores a soft-deleted record. Admin only.

### Filters and Reports

#### `GET /records/filter/`

Filters the authenticated user's non-deleted records by optional query params:

- `date`
- `category`
- `type`

Example:

```http
GET /records/filter/?date=2026-04-06&category=food&type=expense
```

Allowed for `Admin` and `Analyst`.

#### `GET /records/income/`

Returns total income for the authenticated user.

Example response:

```json
{
  "TotalIncome": 5000
}
```

#### `GET /records/expense/`

Returns total expense for the authenticated user.

Example response:

```json
{
  "TotalExpense": 1200
}
```

#### `GET /records/balance/`

Returns income minus expense for the authenticated user.

Example response:

```json
{
  "Balance": 3800
}
```

#### `GET /records/category/`

Returns category-wise expense totals for the authenticated user.

#### `GET /records/recent`

Returns the latest 10 non-deleted records for the authenticated user ordered by date descending.

This route requires authentication but does not currently apply role-based access middleware.

#### `GET /records/monthlyAnalysis/`

Returns the latest 6 months of grouped income and expense totals for the authenticated user.

## Scripts

- `npm start` - run the server
- `npm run dev` - run with nodemon
- `npm test` - placeholder script, no tests are configured yet

## Current Notes

- The JWT secret is hardcoded in [`app.js`](/c:/Users/naren/OneDrive/Desktop/Finance_backend/app.js)
- The server code is currently implemented in a single file: [`app.js`](/c:/Users/naren/OneDrive/Desktop/Finance_backend/app.js)
- Record creation is restricted to `Admin`
- Some response messages contain small spelling inconsistencies from the current implementation
- There is no automated test coverage yet

## postman APIs Link:https://muramneelima8-1757960.postman.co/workspace/Muram-Neelima's-Workspace~70adcb01-cb6e-46fd-8816-a0026075010f/collection/53772113-f1eb1b92-0018-492a-9c93-fb44d78b2959?action=share&source=copy-link&creator=53772113
