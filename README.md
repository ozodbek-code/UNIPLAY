# UNIPLAY

> PLAY WITHOUT LIMITS

Sports field booking platform for South Korea: football, tennis and basketball.

## Stack

NestJS, GraphQL (Apollo), MongoDB (Mongoose), TypeScript

## Apps

| App             | Purpose                                               |
| --------------- | ----------------------------------------------------- |
| `uniplay-api`   | Main GraphQL server                                   |
| `uniplay-batch` | Scheduled jobs (booking status, reminders, top ranks) |

## Getting started

```bash
npm install             # Node.js 22.22.3 or newer
cp .env.example .env      # then fill in SECRET_TOKEN and MONGO_DEV
npm run start:dev         # API:   http://localhost:4001/graphql
npm run start:dev:batch   # Batch: http://localhost:4002
```
