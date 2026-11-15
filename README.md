# Libri Admin

Admin panel for managing the Libri catalog and triggering crawler runs.

Built with Vue 3, Vite, TypeScript, Clerk authentication, and Nuxt UI.

## Features

- Browse books with pagination, filtering, and sorting
- Add, edit, and delete books
- Upload or replace cover images while managing books
- Trigger crawler runs for all sources or a single source
- Browse crawl history with status, books found, and error details
- Receive live crawler status updates in the UI via SSE
- Review and resolve books with invalid ISBNs via the purgatory queue
- Protect admin access with Clerk-issued JWTs

## Requirements

- Node.js 20+
- pnpm
- A running [`libri-api`](https://github.com/masiama/libri-api) instance
- A Clerk application with a publishable key and JWT template

## Environment variables

Create a local env file from the example:

```bash
cp .env.example .env
```

Available variables:

```bash
VITE_CLERK_PUBLISHABLE_KEY=pk_***
VITE_CLERK_JWT_TEMPLATE=libri-api
VITE_API_BASE=http://localhost:8080
VITE_SENTRY_DSN=https://****@****.ingest.de.sentry.io/****
SENTRY_AUTH_TOKEN=sntrys_****
```

Notes:

- `VITE_API_BASE` should point to the host running [`libri-api`](https://github.com/masiama/libri-api)
- `VITE_CLERK_JWT_TEMPLATE` must match the Clerk JWT template expected by the API

## Getting started

Install dependencies:

```bash
pnpm install
```

Start the development server:

```bash
pnpm dev
```

The app runs on [http://localhost:3000](http://localhost:3000).

## Authentication

`libri-admin` authenticates users with Clerk and sends a Bearer token to
[`libri-api`](https://github.com/masiama/libri-api).

To access admin endpoints successfully:

- the API must trust your Clerk JWKS URL
- the JWT template used by the admin must match the one expected by the API
- the signed-in user must have `role` set to `admin` (full access) or `editor`
  (books only)

Example Clerk public metadata:

```json
{
  "role": "admin"
}
```
