# 1. One application with modules, not microservices

Accepted, 2026-12-15

## Context

The shop has clear areas: catalog, cart, orders, payments, notifications. They could each be a service.

## Decision

One API with a module per area. Only work that is slow or can fail on its own runs outside of it: sending emails (Lambda) and the payment jobs (a scheduled task from the same image).

## Consequences

- Placing an order changes stock, order and cart in one database transaction. With separate services this would need a saga and its failure cases.
- One thing to deploy, test and watch.
- All areas scale together. That is fine as long as they are limited by the database and not by CPU.
- Modules call each other's services and do not share routes, so one can be moved out later.
