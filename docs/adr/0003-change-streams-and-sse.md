# 3. Change streams and Server-Sent Events for notifications

Accepted, 2026-12-15

## Context

An admin ships an order on one API instance while the customer is connected to another one.

## Decision

Notifications are saved in MongoDB. Every instance watches the collection and forwards new ones to its own connections as Server-Sent Events.

## Consequences

- No Redis or other broker to run and pay for.
- A notification is always saved before it is shown, so nothing is missing after a reload.
- Messages only go from the server to the browser. That is all the shop needs, so WebSockets would only add work.
- The website reads the stream with `fetch`, because `EventSource` cannot send the access token.
- MongoDB has to be a replica set. Transactions need that anyway.
