# 2. ECS Fargate for the API, Lambda for emails

Accepted, 2026-12-15

## Context

The API could run on Lambda, ECS Fargate, EC2 or Kubernetes.

## Decision

Fargate for the API, Lambda for emails.

## Consequences

- Live notifications keep a connection open for a long time. On Lambda that is limited to 15 minutes and paid for every second.
- A container keeps its database connections. Many Lambda instances would open more than a small Atlas cluster allows.
- Emails are short, independent and come in bursts, which is what Lambda is good at. The queue takes care of retries.
- Fargate costs money without visitors, mostly for the load balancer. Kubernetes would cost more and bring nothing this shop needs.
