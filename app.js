const state = { funds: [], selectedFundId: '' };

const fundGrid = document.querySelector('#fundGrid');
const fundSelect = document.querySelector('#fundSelect');
const fundCount = document.querySelector('#fundCount');
const minimumHint = document.querySelector('#minimumHint');
const form = document.querySelector('#subscriptionForm');
const submitButton = document.querySelector('#submitButton');
const agentForm = document.querySelector('#agentForm');
const agentPrompt = document.querySelector('#agentPrompt');
const generatedSurface = document.querySelector('#generatedSurface');

function renderFundOptions() {
  fundSelect.innerHTML = '<option value="">Select a fund</option>' + state.funds.map((fund) =>
    `<option value="${fund.id}">${fund.name}</option>`
  ).join('');
}

function renderFunds() {
  fundGrid.innerHTML = state.funds.map((fund) => `
    <div class="col-md-6">
      <article class="card fund-card border-0 shadow-sm h-100 ${fund.id === state.selectedFundId ? 'selected' : ''}" data-fund-id="${fund.id}" tabindex="0">
        <div class="card-body p-4">
          <div class="d-flex justify-content-between align-items-start mb-3">
            <span class="badge text-bg-light border">${fund.category}</span>
            <span class="small fw-semibold risk-${fund.risk.toLowerCase()}">${fund.risk} risk</span>
          </div>
          <h3 class="h6 mb-1">${fund.name}</h3>
          <div class="row mt-4 g-2">
            <div class="col-6"><div class="text-secondary small">NAV</div><strong>₹${fund.nav}</strong></div>
            <div class="col-6"><div class="text-secondary small">1Y return</div><strong class="text-success">+${fund.return1y}%</strong></div>
          </div>
        </div>
      </article>
    </div>`).join('');

  document.querySelectorAll('.fund-card').forEach((card) => {
    card.addEventListener('click', () => selectFund(card.dataset.fundId));
    card.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') selectFund(card.dataset.fundId);
    });
  });
}

function selectFund(fundId) {
  state.selectedFundId = fundId;
  fundSelect.value = fundId;
  const fund = state.funds.find((item) => item.id === fundId);
  minimumHint.textContent = `Minimum investment: ₹${fund?.minInvestment ?? 100}`;
  const amount = document.querySelector('#amount');
  amount.min = fund?.minInvestment ?? 100;
  renderFunds();
}

if (fundSelect) fundSelect.addEventListener('change', (event) => selectFund(event.target.value));

if (form) form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!form.checkValidity()) {
    form.classList.add('was-validated');
    return;
  }

  submitButton.disabled = true;
  submitButton.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Submitting';

  const payload = {
    fundId: fundSelect.value,
    investorName: document.querySelector('#investorName').value,
    email: document.querySelector('#email').value,
    amount: document.querySelector('#amount').value,
    sip: document.querySelector('#sip').checked
  };

  try {
    const response = await fetch('/api/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await response.json();

    if (!response.ok) {
      showAlert('danger', result.error);
    } else {
      showAlert('success', `Subscription ${result.dataModel.id} submitted successfully.`);
      form.reset();
      form.classList.remove('was-validated');
      state.selectedFundId = '';
      minimumHint.textContent = 'Minimum depends on selected fund';
      renderFunds();
      await loadSubscriptions();
    }
  } catch (_error) {
    showAlert('danger', 'Unable to submit. Please try again.');
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = 'Subscribe';
  }
});

function showAlert(type, message) {
  document.querySelector('#alertContainer').innerHTML = `
    <div class="alert alert-${type} alert-dismissible fade show" role="alert">
      ${message}
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    </div>`;
}

async function loadSubscriptions() {
  const response = await fetch('/api/subscriptions');
  const payload = await response.json();
  const rows = payload.dataModel.subscriptions;
  const tbody = document.querySelector('#subscriptionRows');
  const count = document.querySelector('#subscriptionCount');
  const portfolioCount = document.querySelector('#portfolioCount');
  if (count) count.textContent = `${rows.length} record${rows.length === 1 ? '' : 's'}`;
  if (portfolioCount) portfolioCount.textContent = String(rows.length);
  if (!tbody) return;
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-secondary py-4">No subscriptions yet</td></tr>';
    return;
  }
  tbody.innerHTML = [...rows].reverse().map((item) => `
    <tr>
      <td class="fw-semibold">${item.id}</td><td>${item.fund.name}</td><td>${item.investorName}</td>
      <td>₹${item.amount.toLocaleString('en-IN')}</td><td>${item.sip ? 'Monthly SIP' : 'Lumpsum'}</td>
      <td><span class="badge text-bg-success-subtle text-success">${item.status}</span></td>
    </tr>`).join('');
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  }[character]));
}

function renderA2UIComponent(component, dataModel) {
  switch (component.component) {
    case 'BootstrapCardGrid':
      return `<div class="col-12"><section class="card border-0 shadow-sm"><div class="card-body p-4"><div class="d-flex justify-content-between align-items-center mb-3"><h3 class="h5 mb-0">${escapeHtml(component.props?.title || 'Funds')}</h3><span class="badge text-bg-primary-subtle text-primary">AI selected</span></div><div class="row g-3">${dataModel.funds.map((fund) => `<div class="col-md-${component.props?.columns === '3' ? '4' : component.props?.columns === '4' ? '3' : '6'}"><article class="card h-100 fund-card"><div class="card-body"><span class="badge text-bg-light border mb-2">${escapeHtml(fund.category)}</span><h4 class="h6">${escapeHtml(fund.name)}</h4><div class="d-flex justify-content-between mt-3"><div><span class="text-secondary small d-block">NAV</span><strong>₹${fund.nav}</strong></div><div><span class="text-secondary small d-block">1Y return</span><strong class="text-success">+${fund.return1y}%</strong></div></div></div></article></div>`).join('')}</div></div></section></div>`;

    case 'BootstrapFundCard':
      return `<div class="col-12"><section class="card border-0 shadow-sm"><div class="card-body p-4"><div class="d-flex justify-content-between align-items-center mb-3"><h3 class="h5 mb-0">${escapeHtml(component.props?.title || 'Mutual funds')}</h3><span class="badge text-bg-primary-subtle text-primary">AI selected</span></div><div class="row g-3">${dataModel.funds.map((fund) => `
        <div class="col-md-6"><article class="card h-100 fund-card"><div class="card-body"><span class="badge text-bg-light border mb-2">${escapeHtml(fund.category)}</span><h4 class="h6">${escapeHtml(fund.name)}</h4><div class="d-flex justify-content-between mt-3"><div><span class="text-secondary small d-block">NAV</span><strong>₹${fund.nav}</strong></div><div><span class="text-secondary small d-block">1Y return</span><strong class="text-success">+${fund.return1y}%</strong></div></div></div></article></div>`).join('')}</div></div></section></div>`;

    case 'BootstrapSubscriptionForm':
      return `<div class="col-12"><section class="card border-0 shadow-sm"><div class="card-body p-4"><h3 class="h5 mb-3">${escapeHtml(component.props?.title || 'Subscribe')}</h3><form class="a2ui-form" novalidate><div class="row g-3"><div class="col-md-6"><label class="form-label">Mutual fund</label><select name="fundId" class="form-select" required><option value="">Select a fund</option>${dataModel.funds.map((fund) => `<option value="${escapeHtml(fund.id)}">${escapeHtml(fund.name)}</option>`).join('')}</select></div><div class="col-md-6"><label class="form-label">Investor name</label><input name="investorName" class="form-control" required></div><div class="col-md-6"><label class="form-label">Email</label><input name="email" type="email" class="form-control" required></div><div class="col-md-6"><label class="form-label">Amount</label><div class="input-group"><span class="input-group-text">₹</span><input name="amount" type="number" min="100" class="form-control" required></div></div><div class="col-12"><div class="form-check"><input name="sip" class="form-check-input" type="checkbox"><label class="form-check-label">Monthly SIP</label></div></div><div class="col-12"><button class="btn btn-primary" type="submit">${escapeHtml(component.props?.submitLabel || 'Subscribe')}</button></div></div></form></section></div>`;

    case 'BootstrapTable':
      return `<div class="col-12"><section class="card border-0 shadow-sm"><div class="card-body p-4"><h3 class="h5 mb-3">${escapeHtml(component.props?.title || 'Subscriptions')}</h3><div class="table-responsive"><table class="table table-hover mb-0"><thead><tr><th>Reference</th><th>Fund</th><th>Investor</th><th>Amount</th><th>Status</th></tr></thead><tbody>${dataModel.subscriptions.length ? dataModel.subscriptions.map((item) => `<tr><td>${escapeHtml(item.id)}</td><td>${escapeHtml(item.fund.name)}</td><td>${escapeHtml(item.investorName)}</td><td>₹${item.amount}</td><td><span class="badge text-bg-success-subtle text-success">${escapeHtml(item.status)}</span></td></tr>`).join('') : '<tr><td colspan="5" class="text-secondary py-4 text-center">No subscriptions yet</td></tr>'}</tbody></table></div></div></section></div>`;

    case 'BootstrapAlert':
      return `<div class="col-12"><div class="alert alert-${escapeHtml(component.props?.variant || 'info')}">${escapeHtml(component.props?.text || 'Update')}</div></div>`;

    default:
      return '';
  }
}

function bindGeneratedForms() {
  document.querySelectorAll('.a2ui-form').forEach((form) => {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!form.checkValidity()) {
        form.classList.add('was-validated');
        return;
      }
      const values = Object.fromEntries(new FormData(form));
      values.sip = form.elements.sip.checked;

      try {
        const response = await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
        const result = await response.json();
        showAlert(response.ok ? 'success' : 'danger', response.ok ? `Subscription ${result.dataModel.id} submitted successfully.` : result.error);
        if (response.ok) {
          await loadSubscriptions();
          await generateSurface(agentPrompt.value);
        }
      } catch (_error) {
        showAlert('danger', 'Unable to submit. Please try again.');
      }
    });
  });
}

async function generateSurface(prompt) {
  const button = document.querySelector('#generateButton');
  if (button) {
    button.disabled = true;
    button.innerHTML = '<span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Generating';
  }

  if (generatedSurface) {
    generatedSurface.setAttribute('aria-busy', 'true');
    generatedSurface.innerHTML = `
      <div class="col-12">
        <section class="card border-0 shadow-sm" aria-live="polite">
          <div class="card-body d-flex align-items-center justify-content-center gap-3 py-5">
            <div class="spinner-border text-primary" role="status">
              <span class="visually-hidden">Generating UI components</span>
            </div>
            <div>
              <strong class="d-block">Generating your layout</strong>
              <span class="text-secondary small">Local Llama is selecting approved Bootstrap components...</span>
            </div>
          </div>
        </section>
      </div>`;
  }

  try {
    const response = await fetch('/api/agent/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt }) });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error);

    const dataModel = payload.dataModel;
    generatedSurface.innerHTML = payload.components.map((component) => renderA2UIComponent(component, dataModel)).join('');
    bindGeneratedForms();
    document.querySelector('#generatorMode').textContent = payload.a2uiMeta.generatedBy === 'demo-fallback' ? 'Demo fallback' : `AI: ${payload.a2uiMeta.generatedBy}`;
  } catch (error) {
    generatedSurface.innerHTML = '';
    showAlert('danger', error.message);
  } finally {
    if (generatedSurface) generatedSurface.setAttribute('aria-busy', 'false');
    if (button) {
      button.disabled = false;
      button.textContent = 'Generate UI';
    }
  }
}

if (agentForm) {
  agentForm.addEventListener('submit', (event) => {
    event.preventDefault();
    generateSurface(agentPrompt.value).finally(() => {
      bootstrap.Modal.getInstance(document.querySelector('#layoutModal'))?.hide();
    });
  });
}

const resetLayoutButton = document.querySelector('#resetLayoutButton');
if (resetLayoutButton) {
  resetLayoutButton.addEventListener('click', () => {
    agentPrompt.value = 'Show available mutual funds, a subscription form, and recent subscriptions';
    generateSurface(agentPrompt.value);
  });
}

loadSubscriptions();
generateSurface(agentPrompt?.value || 'Show available mutual funds, a subscription form, and recent subscriptions');
