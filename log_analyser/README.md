# Splunk AI Triage POC

A Node.js proof of concept that receives Splunk alert webhooks, enriches incidents with distributed trace logs, analyzes them using a local Ollama model, and sends a Microsoft Teams Adaptive Card.

## How It Works

1. Splunk sends an alert to `POST /webhooks/splunk`.
2. The server validates the payload and deduplicates repeated service/message alerts for one hour.
3. The alert is queued and trace logs are retrieved from the configured Splunk API.
4. Ollama analyzes the alert and trace using a strict Zod/JSON schema.
5. The resulting root cause, severity, suspected service, and suggested fix are posted to Microsoft Teams.

## Requirements

- Node.js 18 or newer
- [Ollama](https://ollama.com/) running locally or remotely
- A compatible Ollama model, such as `llama3.1:8b`

## Setup

Install dependencies:

```bash
npm install
```

Pull the configured Ollama model if it is not already available:

```bash
ollama pull llama3.1:8b
```

Configure `.env`:

```dotenv
PORT=3000
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=llama3.1:8b
SPLUNK_API_URL=http://localhost:3000/mock-splunk
SPLUNK_UI_URL=http://localhost:8000
TEAMS_WEBHOOK_URL=http://localhost:3000/mock-teams/webhook
```

For production use, replace the mock Splunk and Teams URLs with the real endpoints.

## Run

Start the server:

```bash
npm start
```

The server will run at `http://localhost:3000`.

In a second terminal, send the included mock alerts:

```bash
npm run simulate
```

The mock teams receiver prints the generated Adaptive Card to the server console.

## API Endpoints

### `POST /webhooks/splunk`

Splunk alert webhook. The payload should contain:

```json
{
  "search_name": "Checkout_Service_Unhandled_Exception",
  "result": {
    "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736",
    "service_name": "payment-checkout-service",
    "message": "TypeError: Cannot read properties of undefined"
  }
}
```

- Returns `202 Accepted` when queued.
- Returns `200 Deduplicated` when the same service/message was recently received.
- Returns `400 Bad Request` when `result.trace_id` is missing.

### `GET /mock-splunk/traces/:traceId`

Returns mock distributed trace logs for POC trace IDs.

### `POST /mock-teams/webhook`

Receives and prints mock Microsoft Teams Adaptive Card payloads.

## Environment Variables

| Variable | Description | Default in POC |
| --- | --- | --- |
| `PORT` | Express server port | `3000` |
| `OLLAMA_HOST` | Ollama server URL | `http://localhost:11434` |
| `OLLAMA_MODEL` | Ollama model used for triage | `llama3.1:8b` |
| `SPLUNK_API_URL` | API base URL used to fetch trace logs | `http://localhost:3000/mock-splunk` |
| `SPLUNK_UI_URL` | Splunk UI base URL used in the Teams card | `http://localhost:8000` |
| `TEAMS_WEBHOOK_URL` | Microsoft Teams webhook or mock receiver URL | `http://localhost:3000/mock-teams/webhook` |

## POC Behavior

- Deduplication is kept in memory and resets when the server restarts.
- The processing queue is single-worker and held in memory.
- The mock trace lookup is an implementation example for replacing with real Splunk search/API integration.
- The generated card is sent as an incoming webhook payload to Microsoft Teams.
