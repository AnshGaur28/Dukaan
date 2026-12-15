# Infrastructure

Terraform for running the shop on AWS. Nothing here runs by itself: you create it from your own computer, and GitHub Actions only deploys new versions into it.

## What it creates

| Part | AWS service |
| --- | --- |
| One public address for shop, API and images | CloudFront |
| Website files, uploaded images | S3 (private, only CloudFront can read them) |
| API | ECS Fargate, 1 to 4 tasks, behind a private load balancer |
| Images of the API | ECR, scanned on every push |
| Cancelling unpaid orders | EventBridge Scheduler, starts a small ECS task every 5 minutes |
| Emails | SQS, Lambda, SES, with a dead letter queue |
| Passwords and keys | Secrets Manager |
| Alarms, budget | CloudWatch, SNS, AWS Budgets |
| Deploying without stored AWS keys | IAM role for GitHub Actions (OIDC) |

The database is MongoDB Atlas, outside of AWS. The free tier is enough to start.

## Cost

Expect roughly 30 to 40 USD a month with one task and little traffic. The load balancer is about half of that, and it costs the same when nobody visits. Check the [AWS calculator](https://calculator.aws) for your region. `min_tasks = 0` pauses the API, and `terraform destroy` removes everything, once you have emptied the uploads bucket.

## Set it up once

You need Terraform 1.10 or newer, the AWS CLI with a login to your account, and a MongoDB Atlas cluster.

1. Create the bucket for the Terraform state.

   ```bash
   cd infra/bootstrap && terraform init && terraform apply
   ```

2. In `infra`, create `backend.hcl` with the bucket name from step 1:

   ```hcl
   bucket = "e-dukaan-tfstate-<account id>"
   region = "ap-south-1"
   ```

3. Copy `terraform.tfvars.example` to `terraform.tfvars` and fill it in. Then create everything:

   ```bash
   terraform init -backend-config=backend.hcl && terraform apply
   ```

4. Copy `secrets.example.json` to `secrets.json`, fill it in and store it in AWS. Every key has to be there. Leave a value empty to switch that feature off. Delete the file afterwards.

   ```bash
   aws secretsmanager put-secret-value --secret-id e-dukaan-prod --secret-string file://secrets.json
   ```

5. In GitHub, open Settings, Environments, create `production` and add the values from `terraform output github_variables` as variables.
6. Run the **Deploy** workflow in GitHub Actions. Until then the API has no image to start, so its first tasks fail. That is expected.
7. Confirm the two emails from AWS: one for the alarms, one for the sender address.

## Afterwards

- **Atlas access list.** Without a NAT gateway the tasks have changing addresses, so Atlas must allow `0.0.0.0/0` and the database is protected by its password and TLS only. Set `enable_nat_gateway = true` and allow the address from `terraform output nat_ip` to close that.
- **Email.** New accounts can only send to confirmed addresses. Ask for production access in the SES console before you open the shop.
- **Login and payments.** Register `<url>/api/v1/auth/oauth/google/callback`, `<url>/api/v1/auth/oauth/x/callback` and the Razorpay webhook `<url>/api/v1/payments/webhook`.
- **Changed a secret or an environment variable?** Run the Deploy workflow again. Running tasks keep the old values.
- **Second environment.** Use another `environment` value and another state key: `terraform init -reconfigure -backend-config=backend.hcl -backend-config="key=e-dukaan/staging.tfstate"`.

## Check changes without an AWS account

```bash
terraform init -backend=false && terraform validate && terraform test
```
