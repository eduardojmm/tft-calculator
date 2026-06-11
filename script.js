/**
 * TFT Probability Calculator Logic
 * Uses Monte Carlo simulation to estimate odds.
 */

// --- Constants & Data ---

// Drop Rates by Level [Lvl 1-10] -> { cost: probability }
// Note: Arrays are 0-indexed, so we'll map Level 1 to index 0.
const DROP_RATES = [
    { 1: 1.00, 2: 0.00, 3: 0.00, 4: 0.00, 5: 0.00 }, // Lvl 1
    { 1: 1.00, 2: 0.00, 3: 0.00, 4: 0.00, 5: 0.00 }, // Lvl 2
    { 1: 0.75, 2: 0.25, 3: 0.00, 4: 0.00, 5: 0.00 }, // Lvl 3
    { 1: 0.55, 2: 0.30, 3: 0.15, 4: 0.00, 5: 0.00 }, // Lvl 4
    { 1: 0.45, 2: 0.33, 3: 0.20, 4: 0.02, 5: 0.00 }, // Lvl 5
    { 1: 0.30, 2: 0.40, 3: 0.25, 4: 0.05, 5: 0.00 }, // Lvl 6
    { 1: 0.19, 2: 0.30, 3: 0.40, 4: 0.10, 5: 0.01 }, // Lvl 7
    { 1: 0.18, 2: 0.25, 3: 0.32, 4: 0.22, 5: 0.03 }, // Lvl 8 (Updated Set 10/11 common generic values, user defined specific lvl 8 is 15/20/32/30/3?? Let's follow USER input literally)
    { 1: 0.10, 2: 0.20, 3: 0.25, 4: 0.35, 5: 0.10 }, // Lvl 9 (Generic, check user prompt)
    { 1: 0.05, 2: 0.10, 3: 0.20, 4: 0.40, 5: 0.25 }  // Lvl 10
];

// Re-mapping user specific values from prompt accurately:
// Lvl 8: 15% 20% 32% 30% 3%
// Lvl 9: 10% 17% 25% 33% 15%
// Lvl 10: 5% 10% 20% 40% 25%
const USER_DROP_RATES = [
    [1.00, 0, 0, 0, 0],       // 1
    [1.00, 0, 0, 0, 0],       // 2
    [0.75, 0.25, 0, 0, 0],    // 3
    [0.55, 0.30, 0.15, 0, 0], // 4
    [0.45, 0.33, 0.20, 0.02, 0], // 5
    [0.30, 0.40, 0.25, 0.05, 0], // 6
    [0.19, 0.30, 0.40, 0.10, 0.01], // 7
    [0.15, 0.20, 0.32, 0.30, 0.03], // 8
    [0.10, 0.17, 0.25, 0.33, 0.15], // 9
    [0.05, 0.10, 0.20, 0.40, 0.25]  // 10
];

// Pool Config
// [Cost] -> { distinct: N, copies: M }
const POOL_CONFIG = {
    1: { distinct: 14, copies: 30 },
    2: { distinct: 13, copies: 25 },
    3: { distinct: 13, copies: 18 },
    4: { distinct: 12, copies: 10 },
    5: { distinct: 12, copies: 9 }
};

// --- DOM Elements ---
const elLevel = document.getElementById('level');
const elGold = document.getElementById('gold');
const elCopiesOut = document.getElementById('copies-out');
const elWanted = document.getElementById('wanted');
const btnCalc = document.getElementById('calc-btn');
const resultsContainer = document.getElementById('results-container');
const costBtns = document.querySelectorAll('.cost-btn');

let selectedCost = 4; // Default

// --- Event Listeners ---

costBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        // UI Update
        costBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        // Logic Update
        selectedCost = parseInt(btn.dataset.value);
    });
});

btnCalc.addEventListener('click', () => {
    calculateAndRender();
});

// --- Core Logic ---

function calculateAndRender() {
    // 1. Get Inputs
    const level = parseInt(elLevel.value);
    const gold = parseInt(elGold.value);
    const copiesOut = parseInt(elCopiesOut.value);
    const wanted = parseInt(elWanted.value);

    // Validate
    if (gold < 2) {
        alert("Ouro insuficiente para roletar (Mínimo 2)");
        return;
    }

    // 2. Prepare Pool Data
    // Total copies of THIS specific unit available in the world initially
    const initialTargetCopies = POOL_CONFIG[selectedCost].copies; 
    
    // Validate Copies Out
    if (copiesOut >= initialTargetCopies) {
        resultsContainer.innerHTML = `<div class="empty-state">Impossível encontrar. Todas as ${initialTargetCopies} cópias já foram compradas.</div>`;
        return;
    }

    // Target Pool Size (Specific Unit)
    const currentTargetPool = initialTargetCopies - copiesOut;

    // Total Pool Size for this COST (All units of this cost)
    // Formula: (Distinct Champs * Copies per Champ) - Copies Out
    // We assume "Conservative" -> other units are full.
    const totalPoolForCost = (POOL_CONFIG[selectedCost].distinct * POOL_CONFIG[selectedCost].copies) - copiesOut;

    // 3. Run Simulation
    const SIMULATIONS = 50000;
    const results = {}; // { 1: count, 2: count, ... }
    
    // Initialize results map
    for (let i = 1; i <= wanted; i++) results[i] = 0;

    // Simulation Loop
    for (let i = 0; i < SIMULATIONS; i++) {
        let simGold = gold;
        let found = 0;
        
        // Dynamic pool for this run (thins as we buy)
        let runTargetPool = currentTargetPool;
        let runTotalPool = totalPoolForCost;

        while (simGold >= 2) {
            simGold -= 2; // Roll cost
            
            // Generate 5 Shop Slots
            for (let slot = 0; slot < 5; slot++) {
                // A. Determine Cost of Slot
                const costRoll = Math.random();
                let chosenCost = 1;
                let cumProb = 0;
                
                // Get drop rates for current level (index level-1)
                const rates = USER_DROP_RATES[level - 1];
                
                for (let c = 0; c < 5; c++) {
                    cumProb += rates[c];
                    if (costRoll < cumProb) {
                        chosenCost = c + 1;
                        break;
                    }
                }

                // B. If Cost Matches, Determine Unit
                if (chosenCost === selectedCost) {
                    // Probability of being OUR unit = My Copies / Total Copies of this cost
                    const unitProb = runTargetPool / runTotalPool;
                    
                    if (Math.random() < unitProb) {
                        // FOUND IT!
                        // Can we buy it?
                        if (simGold >= selectedCost) {
                            simGold -= selectedCost;
                            found++;
                            
                            // Thin the pool for this run
                            runTargetPool--;
                            runTotalPool--;
                            
                            // Optimization: If found enough, stop buying/rolling? 
                            // The user asks probability to find 1, 2, 3...
                            // Usually you stop when you hit your goal. 
                            // BUT, let's just count how many we CAN find with total gold.
                            // The aggregated stats will show P(>=1), P(>=2), etc.
                        }
                    }
                }
            }
        }
        
        // Record Stats
        // If found 3, it counts for "Find 1", "Find 2", and "Find 3" buckets?
        // Usually probability displays "At least X".
        for (let w = 1; w <= wanted; w++) {
            if (found >= w) {
                results[w]++;
            }
        }
    }

    // 4. Render
    let html = '';
    for (let w = 1; w <= wanted; w++) {
        const prob = ((results[w] / SIMULATIONS) * 100).toFixed(1);
        let colorClass = 'card-value';
        if (prob > 70) colorClass += ' highlight-value';
        
        html += `
            <div class="result-card" style="animation-delay: ${w * 0.1}s">
                <span class="card-label">Encontrar ${w}+</span>
                <span class="${colorClass}">${prob}%</span>
            </div>
        `;
    }

    // Add Metadata/Stats
    // html += `<div class="info-footer">Média de Cópias: ...</div>`;

    resultsContainer.innerHTML = html;
}
