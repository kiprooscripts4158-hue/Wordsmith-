# WORDSMITH deployment notifications

The production workflow now writes a deployment summary, runs the high-severity dependency audit before deployment, and checks the public production response after Cloudflare reports deployment complete.

## Email notifications from GitHub

1. Open the WORDSMITH repository on GitHub.
2. Open **Watch** → **Custom**.
3. Enable **Actions** notifications and save.
4. Open your GitHub account **Settings** → **Notifications** → **Actions**.
5. Enable email delivery for the workflow events you want to receive. GitHub's available event and delivery controls can vary by account settings.

The workflow run itself is the source of truth. A green build alone is not a deployment confirmation: check the separate **Deploy Wordsmith to Cloudflare Pages** run and its production smoke-test step.

## Optional direct SMTP email

For a separate email sent by the deployment workflow, configure repository Actions secrets in **Settings → Secrets and variables → Actions**. Use a dedicated SMTP account or provider credential, not your normal mailbox password. Required values are:

- `WORDSMITH_SMTP_HOST`
- `WORDSMITH_SMTP_PORT`
- `WORDSMITH_SMTP_USER`
- `WORDSMITH_SMTP_PASSWORD`
- `WORDSMITH_NOTIFY_TO`
- `WORDSMITH_NOTIFY_FROM`

For port 587, the workflow uses STARTTLS; use port 465 for implicit TLS. Do not put credentials in source files, commits, issue comments or chat messages. Direct SMTP delivery is not active until these secrets are configured and a successful test email is received.
