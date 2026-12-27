# Shopify Locales Translator

A tool for translating Shopify theme locale files between different languages.

## Description

This project provides a utility for automating the translation of Shopify theme locale files. It helps store owners and developers maintain consistent translations across multiple languages for their Shopify themes.

## Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/shopify-locales-translator.git

# Navigate to the project directory
cd shopify-locales-translator

# Install dependencies
npm install
```

## Usage

```bash
# Basic usage
node translate.js --source en.json --target fr,es,de

# With custom output directory
node translate.js --source en.json --target fr,es,de --output ./translations
```

## Features

- Translate Shopify locale files to multiple languages simultaneously
- Preserve JSON structure and keys
- Support for all languages available through translation APIs
- Maintain formatting and placeholders in translated strings
- Option to review and manually adjust translations

## Configuration and access

Use a hosted Supabase project. Set only the public project URL and public anon
or publishable API key in `.env.local` as shown in `.env.example`. Never use
a service role key or a translation credential in a frontend setting.
The browser's session is kept in memory. Reloading the page or choosing
**Clear this session** discards the local session without revoking other sessions.

Before enabling translations:

1. Configure Supabase Auth for **existing accounts only**. Make sure the
   Magic link or OTP email template includes the one-time code `{{ .Token }}`.
   No account is created by the sign-in form. Verify email delivery and rate limits.
2. Keep the Edge Function gateway's user JWT verification enabled. Supply
   `TRANSLATOR_ALLOWED_USER_IDS` as comma-separated approved Supabase user UUIDs
   in server-only configuration. The function verifies the actual user with
   Supabase Auth, rejects anonymous users and checks this list before any
   chargeable request. Supabase supplies `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
3. Store a translation-only `DEEPL_API_KEY` exclusively in the function's
   secret store. Set a provider usage cap and a per-user gateway rate limit.
   Deny new access if the configuration or identity check fails.
4. Verify denied, expired and approved test sessions in an isolated environment.
   Check the output for credentials before approving an application release.

Translations use at most 50 locale entries and 96 KiB of input per request.
The function sends one provider request per nonempty batch. Failures are not
automatically retried. Keep environment files out of archives and source control.
Revoking exposed keys is necessary even after deleting files from Git.

## License

MIT
