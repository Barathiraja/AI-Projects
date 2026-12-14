# FundFlow — Mutual Fund A2UI Demo

A simple Node.js/Express mutual fund subscription app demonstrating fixed A2UI protocol envelopes with Bootstrap-only UI components.

## Run

```powershell
npm install
npm run dev
```

Open http://localhost:3000.

## API

- `GET /api/funds` — returns available funds in an A2UI `dataModelUpdate` envelope
- `POST /api/subscribe` — validates and creates a subscription
- `GET /api/subscriptions` — returns submitted subscriptions

## Local AI-generated A2UI UI

The app sends prompts to `POST /api/agent/generate`. Ollama receives the complete Bootstrap component catalog and returns A2UI component instructions.

- `BootstrapFundCard`
- `BootstrapSubscriptionForm`
- `BootstrapTable`
- `BootstrapAlert`
- `BootstrapCardGrid`

The browser uses fixed allowlist renderers for these enterprise components and never executes model-generated HTML or JavaScript. Form submissions use `POST /api/subscribe`.

Start Ollama and install the model:

```powershell
ollama pull llama3.2
ollama serve
npm run dev
```

Default model: `llama3.2:latest`

Optional environment variables:

```powershell
$env:OLLAMA_MODEL="llama3.2:latest"
$env:OLLAMA_URL="http://localhost:11434"
