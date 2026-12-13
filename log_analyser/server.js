import express from 'express';
import crypto from 'crypto';
import 'dotenv/config';
import { analyzeTraceAndNotify } from './triage.js';

const app = express();
app.use(express.json());

// In-memory queue & deduplication cache for POC
const queue = [];
const recentAlerts = new Map();
const DEDUPE_TTL_MS = 60 * 60 * 1000; // 1 hour
let isProcessing = false;

async function processQueue() {
  if (isProcessing || queue.length === 0) return;
  isProcessing = true;

  const job = queue.shift();
  try {
    console.log(`\n[Worker] Processing trace_id=${job.traceId} with local Llama...`);
    await analyzeTraceAndNotify(job);
    console.log(`[Worker] Completed triage for trace_id=${job.traceId}`);
  } catch (err) {
    console.error(`[Worker] Error triaging trace_id=${job.traceId}:`, err.message);
  } finally {
    isProcessing = false;
    processQueue();
  }
}

// 1. Splunk Alert Webhook Endpoint
app.post('/webhooks/splunk', (req, res) => {
  const { search_name, result } = req.body;

  if (!result || !result.trace_id) {
    return res.status(400).json({ error: 'Missing result or trace_id in payload' });
  }

  // Deduplicate identical errors within 1 hour
  const signature = crypto
    .createHash('sha256')
    .update(`${result.service_name}:${result.message}`)
    .digest('hex');

  const lastSeen = recentAlerts.get(signature);
  if (lastSeen && Date.now() - lastSeen < DEDUPE_TTL_MS) {
    console.log(`[Dedupe] Suppressing duplicate alert for ${result.service_name}`);
    return res.status(200).json({ status: 'Deduplicated' });
  }
  recentAlerts.set(signature, Date.now());

  console.log(`[Webhook] Queuing alert "${search_name}" (trace_id=${result.trace_id})`);
  queue.push({
    alertName: search_name,
    traceId: result.trace_id,
    serviceName: result.service_name,
    initialError: `${result.message}\n${result.stack_trace || ''}`
  });

  processQueue();
  return res.status(202).json({ status: 'Accepted' });
});

// 2. Mock Splunk Trace Lookup Endpoint
app.get('/mock-splunk/traces/:traceId', (req, res) => {
  const { traceId } = req.params;

  const mockTraces = {
    '4bf92f3577b34da6a3ce929d0e0e4736': [
      `[INFO] [api-gateway] POST /api/v1/checkout (trace_id=${traceId})`,
      `[INFO] [auth-service] Authenticated user_id=9941 (trace_id=${traceId})`,
      `[WARN] [user-profile-service] Redis cache miss for user_id=9941; returned guest object without billing metadata (trace_id=${traceId})`,
      `[ERROR] [payment-checkout-service] TypeError: Cannot read properties of undefined (reading 'stripeCustomerId') at processPayment (/app/src/services/payment.js:84:29)`
    ],
    '9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d': [
      `[INFO] [order-service] Order #88212 placed, publishing inventory reservation event (trace_id=${traceId})`,
      `[WARN] [postgres-exporter] Active connections at 98/100 on primary-db (trace_id=${traceId})`,
      `[ERROR] [order-fulfillment-worker] SequelizeConnectionAcquireTimeoutError: Operation timeout after 10000ms at reserveInventory (/app/src/repositories/inventoryRepo.js:31:15)`
    ]
  };

  const logs = mockTraces[traceId] || [`[ERROR] No distributed trace found for ${traceId}`];
  res.json({ trace_id: traceId, logs });
});

// 3. Mock Microsoft Teams Receiver Endpoint
app.post('/mock-teams/webhook', (req, res) => {
  console.log('\n================ MOCK TEAMS CARD RECEIVED ================');
  console.log(JSON.stringify(req.body.attachments[0].content, null, 2));
  console.log('==========================================================\n');
  res.status(200).send('1');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
