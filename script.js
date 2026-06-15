/**
 * TFT Probability Calculator Logic
 * Uses Monte Carlo simulation to estimate odds.
 */

// --- Default Constants (restored on reset) ---

const DEFAULT_DROP_RATES = [
    [1.00, 0,    0,    0,    0   ], // Lvl 1
    [1.00, 0,    0,    0,    0   ], // Lvl 2
    [0.75, 0.25, 0,    0,    0   ], // Lvl 3
    [0.55, 0.30, 0.15, 0,    0   ], // Lvl 4
    [0.45, 0.33, 0.20, 0.02, 0   ], // Lvl 5
    [0.30, 0.40, 0.25, 0.05, 0   ], // Lvl 6
    [0.19, 0.30, 0.40, 0.10, 0.01], // Lvl 7
    [0.15, 0.20, 0.32, 0.30, 0.03], // Lvl 8
    [0.10, 0.17, 0.25, 0.33, 0.15], // Lvl 9
    [0.05, 0.10, 0.20, 0.40, 0.25]  // Lvl 10
];

const DEFAULT_POOL_CONFIG = {
    1: { distinct: 14, copies: 30 },
    2: { distinct: 13, copies: 25 },
    3: { distinct: 13, copies: 18 },
    4: { distinct: 12, copies: 10 },
    5: { distinct: 12, copies: 9  }
};

// --- Live Data (mutated by Settings) ---
let DROP_RATES  = DEFAULT_DROP_RATES.map(row => [...row]);
let POOL_CONFIG = JSON.parse(JSON.stringify(DEFAULT_POOL_CONFIG));

const SIMULATIONS = 50000;
const HIGH_PROBABILITY_THRESHOLD = 70; // % above which a result is highlighted

// --- DOM Elements ---
const elLevel          = document.getElementById('level');
const elGold           = document.getElementById('gold');
const elCopiesOut      = document.getElementById('copies-out');
const elWanted         = document.getElementById('wanted');
const btnCalc          = document.getElementById('calc-btn');
const resultsContainer = document.getElementById('results-container');
const costBtns         = document.querySelectorAll('.cost-btn');

// Settings DOM
const oddsTbody        = document.getElementById('odds-tbody');
const poolTbody        = document.getElementById('pool-tbody');
const btnSave          = document.getElementById('save-settings-btn');
const btnReset         = document.getElementById('reset-settings-btn');
const settingsFeedback = document.getElementById('settings-feedback');

let selectedCost = 4; // Default

// ─── Tab Navigation ────────────────────────────────────────

document.getElementById('tab-bar').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;

    const target = btn.dataset.tab;

    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-view').forEach(v => v.classList.remove('active'));

    btn.classList.add('active');
    document.getElementById(`view-${target}`).classList.add('active');
});

// ─── Calculator Event Listeners ────────────────────────────

costBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        costBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedCost = parseInt(btn.dataset.value);
    });
});

btnCalc.addEventListener('click', () => {
    calculateAndRender();
});

// ─── Settings: Build Tables ────────────────────────────────

function buildOddsTable() {
    oddsTbody.innerHTML = '';
    DROP_RATES.forEach((row, lvlIdx) => {
        const tr = document.createElement('tr');

        const lvlTd = document.createElement('td');
        lvlTd.textContent = `Nível ${lvlIdx + 1}`;
        tr.appendChild(lvlTd);

        row.forEach((val, costIdx) => {
            const td = document.createElement('td');
            const input = document.createElement('input');
            input.type = 'number';
            input.min  = '0';
            input.max  = '100';
            input.step = '1';
            input.value = Math.round(val * 100);
            input.dataset.row  = lvlIdx;
            input.dataset.col  = costIdx;
            input.id = `odds-${lvlIdx}-${costIdx}`;
            input.addEventListener('input', () => updateSumCell(lvlIdx));
            td.appendChild(input);
            tr.appendChild(td);
        });

        // Sum cell
        const sumTd = document.createElement('td');
        sumTd.id = `sum-${lvlIdx}`;
        sumTd.className = 'sum-cell';
        tr.appendChild(sumTd);

        oddsTbody.appendChild(tr);
        updateSumCell(lvlIdx);
    });
}

function updateSumCell(lvlIdx) {
    let total = 0;
    for (let c = 0; c < 5; c++) {
        const input = document.getElementById(`odds-${lvlIdx}-${c}`);
        total += parseFloat(input?.value || 0);
    }
    const cell = document.getElementById(`sum-${lvlIdx}`);
    cell.textContent = total + '%';
    cell.className = 'sum-cell ' + (Math.abs(total - 100) < 0.5 ? 'sum-ok' : 'sum-bad');
}

function buildPoolTable() {
    poolTbody.innerHTML = '';
    for (let cost = 1; cost <= 5; cost++) {
        const { distinct, copies } = POOL_CONFIG[cost];
        const tr = document.createElement('tr');

        const costTd = document.createElement('td');
        costTd.innerHTML = `<span style="color: var(--cost-${cost}); font-weight:700;">★ ${cost}</span>`;
        tr.appendChild(costTd);

        ['distinct', 'copies'].forEach(field => {
            const td = document.createElement('td');
            const input = document.createElement('input');
            input.type  = 'number';
            input.min   = '1';
            input.step  = '1';
            input.value = field === 'distinct' ? distinct : copies;
            input.id    = `pool-${cost}-${field}`;
            td.appendChild(input);
            tr.appendChild(td);
        });

        poolTbody.appendChild(tr);
    }
}

// ─── Settings: Save & Reset ────────────────────────────────

btnSave.addEventListener('click', () => {
    // Validate odds rows sum to ~100
    for (let lvl = 0; lvl < 10; lvl++) {
        let total = 0;
        for (let c = 0; c < 5; c++) {
            total += parseFloat(document.getElementById(`odds-${lvl}-${c}`)?.value || 0);
        }
        if (Math.abs(total - 100) > 0.5) {
            showFeedback(`❌ Nível ${lvl + 1}: a soma das odds deve ser 100% (atual: ${total}%)`, 'error');
            return;
        }
    }

    // Commit odds
    for (let lvl = 0; lvl < 10; lvl++) {
        for (let c = 0; c < 5; c++) {
            DROP_RATES[lvl][c] = parseFloat(document.getElementById(`odds-${lvl}-${c}`).value) / 100;
        }
    }

    // Commit pool
    for (let cost = 1; cost <= 5; cost++) {
        POOL_CONFIG[cost].distinct = parseInt(document.getElementById(`pool-${cost}-distinct`).value);
        POOL_CONFIG[cost].copies   = parseInt(document.getElementById(`pool-${cost}-copies`).value);
    }

    showFeedback('✅ Configurações salvas! O próximo cálculo usará os novos valores.', 'success');
});

btnReset.addEventListener('click', () => {
    DROP_RATES  = DEFAULT_DROP_RATES.map(row => [...row]);
    POOL_CONFIG = JSON.parse(JSON.stringify(DEFAULT_POOL_CONFIG));
    buildOddsTable();
    buildPoolTable();
    showFeedback('↺ Valores restaurados para o padrão.', 'success');
});

function showFeedback(msg, type) {
    settingsFeedback.textContent = msg;
    settingsFeedback.className   = `settings-feedback ${type}`;
    setTimeout(() => {
        settingsFeedback.textContent = '';
        settingsFeedback.className   = 'settings-feedback';
    }, 4000);
}

// ─── Core Calculation Logic ────────────────────────────────

function calculateAndRender() {
    // 1. Get & Validate Inputs
    const level     = parseInt(elLevel.value);
    const gold      = parseInt(elGold.value);
    const copiesOut = parseInt(elCopiesOut.value);
    const wanted    = parseInt(elWanted.value);

    if (isNaN(level) || level < 1 || level > 10) {
        alert("Nível inválido. Escolha entre 1 e 10.");
        return;
    }
    if (isNaN(gold) || gold < 2) {
        alert("Ouro insuficiente para roletar (Mínimo 2).");
        return;
    }
    if (isNaN(copiesOut) || copiesOut < 0) {
        alert("Cópias fora do pool não pode ser negativo.");
        return;
    }
    if (isNaN(wanted) || wanted < 1) {
        alert("Informe quantas cópias deseja encontrar (Mínimo 1).");
        return;
    }

    // 2. Prepare Pool Data
    const { distinct, copies: copiesPerChamp } = POOL_CONFIG[selectedCost];
    const initialTargetCopies = copiesPerChamp;

    if (copiesOut >= initialTargetCopies) {
        resultsContainer.innerHTML = `<div class="empty-state">Impossível encontrar. Todas as ${initialTargetCopies} cópias já foram compradas.</div>`;
        return;
    }

    const currentTargetPool = initialTargetCopies - copiesOut;

    // Total copies of all units of this cost in the pool.
    // We assume only our target unit's copies are removed; others are full.
    const totalPoolForCost = (distinct * copiesPerChamp) - copiesOut;

    // 3. Run Simulation
    const results = new Array(wanted + 1).fill(0);

    for (let i = 0; i < SIMULATIONS; i++) {
        let simGold       = gold;
        let found         = 0;
        let runTargetPool = currentTargetPool;
        let runTotalPool  = totalPoolForCost;

        while (simGold >= 2) {
            simGold -= 2;

            for (let slot = 0; slot < 5; slot++) {
                const costRoll = Math.random();
                let chosenCost = 1;
                let cumProb    = 0;
                const rates    = DROP_RATES[level - 1];

                for (let c = 0; c < 5; c++) {
                    cumProb += rates[c];
                    if (costRoll < cumProb) {
                        chosenCost = c + 1;
                        break;
                    }
                }

                if (chosenCost === selectedCost) {
                    const unitProb = runTargetPool / runTotalPool;
                    if (Math.random() < unitProb) {
                        if (simGold >= selectedCost) {
                            simGold -= selectedCost;
                            found++;
                            runTargetPool--;
                            runTotalPool--;
                        }
                    }
                }
            }
        }

        for (let w = 1; w <= wanted; w++) {
            if (found >= w) results[w]++;
        }
    }

    // 4. Render Results
    let html = '';
    for (let w = 1; w <= wanted; w++) {
        const prob = ((results[w] / SIMULATIONS) * 100).toFixed(1);
        const colorClass = prob > HIGH_PROBABILITY_THRESHOLD
            ? 'card-value highlight-value'
            : 'card-value';

        html += `
            <div class="result-card" style="animation-delay: ${w * 0.1}s">
                <span class="card-label">Encontrar ${w}+</span>
                <span class="${colorClass}">${prob}%</span>
            </div>
        `;
    }

    resultsContainer.innerHTML = html;
}

// ─── Init ──────────────────────────────────────────────────
buildOddsTable();
buildPoolTable();
