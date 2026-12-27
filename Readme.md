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

## Configuration

Copy `.env.example` to an untracked `.env.local` for local development. Set
`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the project URL and
public anon key. Only use values that are safe for browsers. Configure the
same public settings separately for each hosted environment.

The Supabase `translate` Edge Function reads `DEEPL_API_KEY` from its server
secret store. Configure it there before releasing the updated client and
function. The function rejects translation requests if this secret is missing.
Never put translation credentials or a Supabase service role key in a Vite
variable, a browser request or an example file.

Keep local environment files out of source control and release archives.
Removing a file from Git leaves earlier revisions in history. If a private
credential has been shared, revoke it with the provider and replace it in
the server secret store.

## License

MIT
