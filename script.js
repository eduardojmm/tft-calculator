/**
 * TFT Probability Calculator Logic
 * Uses Monte Carlo simulation to estimate odds.
 */

// --- Constants & Data ---

// Drop Rates by Level [Lvl 1-10] -> [cost1%, cost2%, cost3%, cost4%, cost5%]
const DROP_RATES = [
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

// Pool Config: [Cost] -> { distinct champions, copies per champion }
const POOL_CONFIG = {
    1: { distinct: 14, copies: 30 },
    2: { distinct: 13, copies: 25 },
    3: { distinct: 13, copies: 18 },
    4: { distinct: 12, copies: 10 },
    5: { distinct: 12, copies: 9  }
};

const SIMULATIONS = 50000;
const HIGH_PROBABILITY_THRESHOLD = 70; // % above which a result is highlighted

// --- DOM Elements ---
const elLevel       = document.getElementById('level');
const elGold        = document.getElementById('gold');
const elCopiesOut   = document.getElementById('copies-out');
const elWanted      = document.getElementById('wanted');
const btnCalc       = document.getElementById('calc-btn');
const resultsContainer = document.getElementById('results-container');
const costBtns      = document.querySelectorAll('.cost-btn');

let selectedCost = 4; // Default

// --- Event Listeners ---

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

// --- Core Logic ---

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

    // Copies of our target unit still in the pool
    const currentTargetPool = initialTargetCopies - copiesOut;

    // Total copies of all units of this cost in the pool.
    // We assume only our target unit's copies are removed; others are full.
    const totalPoolForCost = (distinct * copiesPerChamp) - copiesOut;

    // 3. Run Simulation
    // results[w] counts how many runs found >= w copies (1-indexed, size wanted+1)
    const results = new Array(wanted + 1).fill(0);

    for (let i = 0; i < SIMULATIONS; i++) {
        let simGold      = gold;
        let found        = 0;
        let runTargetPool = currentTargetPool;
        let runTotalPool  = totalPoolForCost;

        while (simGold >= 2) {
            simGold -= 2; // Each roll costs 2 gold

            // Generate 5 shop slots
            for (let slot = 0; slot < 5; slot++) {
                // A. Determine cost tier of this slot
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

                // B. If the slot matches our target cost, check if it's our unit
                if (chosenCost === selectedCost) {
                    const unitProb = runTargetPool / runTotalPool;

                    if (Math.random() < unitProb) {
                        // Found our unit — buy it if we can afford it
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

        // Tally: a run where we found 3 counts toward P(>=1), P(>=2), P(>=3)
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
