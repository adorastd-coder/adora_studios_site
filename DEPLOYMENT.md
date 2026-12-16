# VRIXO website deployment

The site is static HTML, CSS and JavaScript. Keep the existing custom domain, CNAME and page routes when deploying.

## Before production deployment
- Review changes on a separate branch; verify mobile and desktop layouts, navigation, blog and contact forms.
- Confirm FormSubmit activation and receipt using the configured agency inbox. Avoid submitting sensitive information during testing.
- Check Google Search Console security and indexing reports.
- Confirm the domain renewal and hosting configuration.

## AI chat
The public AI chat is disabled. The legacy Worker source is retained for reference only. If the deployed Worker is no longer used, disable it and revoke its old Groq API key via the corresponding dashboards. Never expose API keys in frontend code. Restore the chat only after a fresh security and functionality review.
