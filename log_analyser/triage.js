import { Ollama } from 'ollama';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import 'dotenv/config';

const ollama = new Ollama({ host: process.env.OLLAMA_HOST });

// Strict schema enforced on local Llama output
const TriageSchema = z.object({
  rootCause: z.string().describe('Concise 2-sentence explanation of why the error happened'),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  suspectedService: z.string().describe('The microservice where the fault originated'),
  suggestedFix: z.string().describe('Actionable step or code fix to resolve the issue')
});

async function fetchTraceLogs(traceId) {
  const res = await fetch(`${process.env.SPLUNK_API_URL}/traces/${traceId}`);
  if (!res.ok) throw new Error(`Failed to fetch Splunk logs: ${res.statusText}`);
  const data = await res.json();
  return data.logs.join('\n');
}

export async function analyzeTraceAndNotify({ alertName, traceId, serviceName, initialError }) {
  // 1. Enrich alert by pulling all distributed OTel logs for this trace_id
  const distributedLogs = await fetchTraceLogs(traceId);
  const combinedContext = `Initial Alert Error:\n${initialError}\n\nDistributed Trace Logs:\n${distributedLogs}`;

  // 2. Call local Llama with enforced JSON Schema
  const response = await ollama.chat({
    model: process.env.OLLAMA_MODEL,
    format: zodToJsonSchema(TriageSchema),
    options: { temperature: 0.1 },
    messages: [
      {
        role: 'system',
        content: 'You are an expert SRE assistant. Analyze the OpenTelemetry logs and stack trace to identify the root cause across microservices.'
      },
      {
        role: 'user',
        content: `Alert: ${alertName}\nReported Service: ${serviceName}\nTrace ID: ${traceId}\n\n${combinedContext}`
      }
    ]
  });

  const analysis = TriageSchema.parse(JSON.parse(response.message.content));

  // 3. Build Microsoft Teams Adaptive Card payload
  const adaptiveCardPayload = {
    type: 'message',
    attachments: [
      {
        contentType: 'application/vnd.microsoft.card.adaptive',
        content: {
          $schema: 'http://adaptivecards.io',
          type: 'AdaptiveCard',
          version: '1.4',
          body: [
            {
              type: 'TextBlock',
              text: `🚨 AI Triage: ${analysis.suspectedService} [${analysis.severity}]`,
              weight: 'Bolder',
              size: 'Medium',
              color: analysis.severity === 'CRITICAL' || analysis.severity === 'HIGH' ? 'Attention' : 'Warning'
            },
            {
              type: 'TextBlock',
              text: `**Alert:** ${alertName} | **Trace ID:** \`${traceId}\``,
              isSubtle: true,
              wrap: true
            },
            {
              type: 'TextBlock',
              text: `**Root Cause:** ${analysis.rootCause}`,
              wrap: true
            },
            {
              type: 'TextBlock',
              text: `**Suggested Fix:** ${analysis.suggestedFix}`,
              wrap: true
            }
          ],
          actions: [
            {
              type: 'Action.OpenUrl',
              title: 'View Full Trace in Splunk',
              url: `${process.env.SPLUNK_UI_URL}/en-US/app/search/search?q=search%20trace_id%3D${traceId}`
            }
          ]
        }
      }
    ]
  };

  // 4. Send to Teams Webhook (or local mock endpoint)
  const teamsRes = await fetch(process.env.TEAMS_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(adaptiveCardPayload)
  });

  if (!teamsRes.ok) {
    throw new Error(`Teams webhook failed: ${teamsRes.statusText}`);
  }
}
