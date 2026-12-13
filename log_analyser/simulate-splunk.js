const WEBHOOK_URL = 'http://localhost:3000/webhooks/splunk';

const mockAlerts = [
  {
    sid: 'scheduler__admin__search__mock_001',
    search_name: 'Checkout_Service_Unhandled_Exception',
    app: 'search',
    owner: 'sre-team',
    result: {
      trace_id: '4bf92f3577b34da6a3ce929d0e0e4736',
      service_name: 'payment-checkout-service',
      severity: 'ERROR',
      message: "TypeError: Cannot read properties of undefined (reading 'stripeCustomerId')",
      stack_trace: [
        "TypeError: Cannot read properties of undefined (reading 'stripeCustomerId')",
        "    at processPayment (/app/src/services/payment.js:84:29)",
        "    at async checkoutHandler (/app/src/controllers/checkout.js:42:18)"
      ].join('\n'),
      _time: new Date().toISOString()
    }
  },
  // Duplicate of alert #1 to test deduplication
  {
    sid: 'scheduler__admin__search__mock_001_dup',
    search_name: 'Checkout_Service_Unhandled_Exception',
    app: 'search',
    owner: 'sre-team',
    result: {
      trace_id: '4bf92f3577b34da6a3ce929d0e0e4736',
      service_name: 'payment-checkout-service',
      severity: 'ERROR',
      message: "TypeError: Cannot read properties of undefined (reading 'stripeCustomerId')",
      _time: new Date().toISOString()
    }
  },
  {
    sid: 'scheduler__admin__search__mock_002',
    search_name: 'Order_DB_Connection_Timeout',
    app: 'search',
    owner: 'sre-team',
    result: {
      trace_id: '9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d',
      service_name: 'order-fulfillment-worker',
      severity: 'CRITICAL',
      message: 'SequelizeConnectionAcquireTimeoutError: Operation timeout after 10000ms',
      stack_trace: [
        'ConnectionAcquireTimeoutError: Operation timeout',
        '    at async reserveInventory (/app/src/repositories/inventoryRepo.js:31:15)'
      ].join('\n'),
      _time: new Date().toISOString()
    }
  }
];

async function runSimulation() {
  for (const payload of mockAlerts) {
    console.log(`Sending alert: ${payload.search_name} (sid=${payload.sid})`);
    const res = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    console.log(`Server response: ${res.status} ${await res.text()}\n`);
  }
}

runSimulation();
