import type { Lesson } from "../types";
import { num, rupees } from "../format";
import { distractors } from "./helpers";

export function emi(principal: number, annualRatePct: number, months: number): number {
  const r = annualRatePct / 12 / 100;
  const f = (1 + r) ** months;
  return (principal * r * f) / (f - 1);
}

export const businessMathLessons: Lesson[] = [
  {
    id: "business-math-01",
    department: "business-math",
    chapter: "Interest",
    title: "Simple and Compound Interest",
    summary: "Interest on interest: the most powerful force in personal finance.",
    minutes: 11,
    blocks: [
      {
        type: "text",
        heading: "Two ways to earn interest",
        body: [
          "**Simple interest** is earned only on the original principal: SI = P·R·T/100.",
          "**Compound interest** is earned on the principal plus accumulated interest. Over many periods the difference becomes enormous.",
        ],
      },
      {
        type: "formula",
        label: "Compound amount",
        expr: "A = P (1 + R/100)ⁿ      CI = A − P",
        note: "For compounding k times a year, use R/k per period and n·k periods.",
      },
      {
        type: "formula",
        label: "Shortcut — CI vs SI over 2 years",
        expr: "CI − SI = P (R/100)²",
      },
      {
        type: "example",
        title: "Worked example",
        problem: "₹10,000 is invested at 10% per annum compounded annually. Find the interest after 3 years.",
        steps: ["A = 10,000 × 1.1³ = 10,000 × 1.331 = ₹13,310.", "CI = 13,310 − 10,000 = ₹3,310 (SI would be ₹3,000)."],
        answer: "₹3,310.",
      },
      {
        type: "activity",
        activity: {
          kind: "calculator",
          id: "compound-interest",
          title: "Compound interest calculator",
          description: "Compare simple and compound growth over time.",
        },
      },
      {
        type: "facts",
        items: ["Rule of 72: money doubles in roughly 72 ÷ R years at R% compound interest.", "More frequent compounding gives a slightly higher effective annual rate."],
      },
      { type: "takeaways", items: ["SI grows linearly; CI grows exponentially.", "CI − SI for 2 years = P(R/100)².", "Use the Rule of 72 for quick estimates."] },
    ],
    questions: [
      {
        kind: "generated",
        id: "bm-01-ci",
        difficulty: 2,
        generate(rng) {
          const p = rng.pick([5000, 8000, 10000, 12000, 15000, 20000, 25000]);
          const [r, n] = rng.pick([[10, 2], [20, 2], [10, 3], [5, 2], [20, 3]] as const);
          const amount = Math.round(p * (1 + r / 100) ** n * 100) / 100;
          const ci = amount - p;
          return {
            key: `${p}-${r}-${n}`,
            prompt: `Find the compound interest on ${rupees(p)} at ${r}% per annum, compounded annually, for ${n} years.`,
            correct: rupees(ci),
            distractors: distractors(rupees(ci), [
              rupees((p * r * n) / 100),
              rupees(amount),
              rupees(p * (1 + r / 100) ** (n - 1) - p),
              rupees(ci + (p * r) / 100),
            ]),
            explanation: `A = ${rupees(p)} × (1.${r < 10 ? "0" + r : r})^${n} = ${rupees(amount)}; CI = A − P = ${rupees(ci)}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "bm-01-diff",
        difficulty: 3,
        generate(rng) {
          const r = rng.pick([4, 5, 8, 10, 12, 15]);
          const diff = rng.pick([16, 20, 25, 36, 40, 48, 50, 64, 72, 90]);
          const p = (diff * 10000) / (r * r);
          if (!Number.isInteger(p)) throw new Error("non-integer");
          return {
            key: `${r}-${diff}`,
            prompt: `The difference between compound and simple interest on a sum for 2 years at ${r}% per annum is ${rupees(diff)}. Find the sum.`,
            correct: rupees(p),
            distractors: distractors(rupees(p), [rupees((diff * 100) / r), rupees(p / 2), rupees(p * 2), rupees((diff * 10000) / (2 * r * r))]),
            explanation: `CI − SI = P(R/100)², so P = ${diff} ÷ (${r}/100)² = ${diff} × 10000 / ${r * r} = ${rupees(p)}.`,
          };
        },
      },
    ],
  },
  {
    id: "business-math-02",
    department: "business-math",
    chapter: "Trade",
    title: "Profit, Loss and Discount",
    summary: "Marked price, selling price, cost price — and the percentages that link them.",
    minutes: 10,
    blocks: [
      {
        type: "text",
        heading: "Three prices",
        body: [
          "**Cost price (CP)** is what the seller paid. **Marked price (MP)** is the label price. **Selling price (SP)** is MP minus any discount.",
          "**Profit % is always calculated on CP**; **discount % is always calculated on MP**. Mixing the bases is the most common mistake.",
        ],
      },
      {
        type: "formula",
        label: "Mark-up and discount combined",
        expr: "SP = CP × (1 + m/100) × (1 − d/100)",
        note: "Net profit % = m − d − m·d/100.",
      },
      {
        type: "example",
        title: "Worked example",
        problem: "A retailer marks goods 40% above cost and gives a 25% discount. What is the profit %?",
        steps: ["Multiplier = 1.40 × 0.75 = 1.05.", "Profit = 5%."],
        answer: "5% profit.",
      },
      { type: "takeaways", items: ["Profit on CP; discount on MP.", "Successive discounts multiply.", "Mark-up and discount combine like successive percentages."] },
    ],
    questions: [
      {
        kind: "generated",
        id: "bm-02-markup",
        difficulty: 2,
        generate(rng) {
          const m = rng.pick([20, 25, 30, 40, 50, 60]);
          const d = rng.pick([10, 15, 20, 25]);
          const net = m - d - (m * d) / 100;
          if (net === 0) throw new Error("zero");
          const lbl = (x: number) => (x >= 0 ? `${num(x)}% profit` : `${num(-x)}% loss`);
          return {
            key: `${m}-${d}`,
            prompt: `A shopkeeper marks an item ${m}% above cost price and allows a discount of ${d}%. What is the overall result?`,
            correct: lbl(net),
            distractors: distractors(lbl(net), [lbl(m - d), lbl(m - d + (m * d) / 100), lbl(-net), lbl((m * d) / 100)]),
            explanation: `Multiplier = ${1 + m / 100} × ${1 - d / 100} = ${num((1 + m / 100) * (1 - d / 100), 4)}, i.e. ${lbl(net)}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "bm-02-successive",
        difficulty: 3,
        generate(rng) {
          const mp = rng.pick([2000, 4000, 5000, 8000, 10000, 12000]);
          const d1 = rng.pick([10, 20, 25]);
          const d2 = rng.pick([5, 10, 20]);
          const sp = mp * (1 - d1 / 100) * (1 - d2 / 100);
          return {
            key: `${mp}-${d1}-${d2}`,
            prompt: `An item marked at ${rupees(mp)} is sold after successive discounts of ${d1}% and ${d2}%. What is the selling price?`,
            correct: rupees(sp),
            distractors: distractors(rupees(sp), [rupees(mp * (1 - (d1 + d2) / 100)), rupees(mp * (1 - d1 / 100)), rupees(mp - sp), rupees(sp + (mp * d2) / 100)]),
            explanation: `SP = ${rupees(mp)} × ${1 - d1 / 100} × ${1 - d2 / 100} = ${rupees(sp)}. Successive discounts multiply, so the total discount is less than ${d1 + d2}%.`,
          };
        },
      },
    ],
  },
  {
    id: "business-math-03",
    department: "business-math",
    chapter: "Taxation",
    title: "GST: India's Goods and Services Tax",
    summary: "How GST is computed and split between the Centre and the States.",
    minutes: 11,
    blocks: [
      {
        type: "text",
        heading: "One nation, one tax",
        body: [
          "GST replaced a web of indirect taxes on **1 July 2017**. It is a **destination-based** tax on value added at each stage, with credit for tax paid on inputs (**input tax credit**).",
          "For an **intra-state** sale, GST is split equally into **CGST** (Centre) and **SGST** (State). For an **inter-state** sale, a single **IGST** is levied by the Centre and apportioned later.",
          "From **22 September 2025** the main GST slabs were rationalised to **5%** and **18%**, with a **40%** rate for a small group of luxury and 'sin' goods; many essentials are exempt (0%).",
        ],
      },
      {
        type: "example",
        title: "Worked example",
        problem: "A Bengaluru shop sells a printer for ₹20,000 + 18% GST to a Bengaluru customer. Find CGST, SGST and the invoice total.",
        steps: ["Total GST = 18% × 20,000 = ₹3,600.", "Intra-state: CGST = SGST = ₹1,800 each.", "Invoice total = ₹23,600."],
        answer: "CGST ₹1,800, SGST ₹1,800, total ₹23,600.",
      },
      {
        type: "activity",
        activity: {
          kind: "selfcheck",
          prompt: "A seller in Maharashtra ships goods to a buyer in Gujarat. Which tax applies?",
          options: ["IGST", "CGST + SGST", "Only SGST of Maharashtra", "No GST on inter-state sales"],
          answerIndex: 0,
          explanation: "Inter-state supplies attract IGST, collected by the Centre.",
        },
      },
      { type: "takeaways", items: ["Intra-state → CGST + SGST (equal halves).", "Inter-state → IGST.", "Input tax credit avoids tax-on-tax."] },
    ],
    questions: [
      {
        kind: "generated",
        id: "bm-03-intra",
        difficulty: 2,
        generate(rng) {
          const value = rng.pick([1200, 2500, 4000, 8000, 15000, 24000, 36000]);
          const rate = rng.pick([5, 18, 40]);
          const cgst = (value * rate) / 200;
          return {
            key: `${value}-${rate}`,
            prompt: `A trader in Tamil Nadu sells goods worth ${rupees(value)} (before tax) to a customer in Tamil Nadu at ${rate}% GST. How much CGST is charged?`,
            correct: rupees(cgst),
            distractors: distractors(rupees(cgst), [rupees(cgst * 2), "₹0 — IGST applies instead", rupees(value + cgst), rupees(cgst / 2)]),
            explanation: `Intra-state, so GST of ${rate}% splits into CGST ${rate / 2}% and SGST ${rate / 2}%. CGST = ${rate / 2}% × ${rupees(value)} = ${rupees(cgst)}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "bm-03-inclusive",
        difficulty: 3,
        generate(rng) {
          const rate = rng.pick([5, 18]);
          const base = rng.pick([1000, 2000, 5000, 10000, 20000, 50000]);
          const inclusive = base * (1 + rate / 100);
          const tax = inclusive - base;
          return {
            key: `${base}-${rate}`,
            prompt: `A product's price is ${rupees(inclusive)} inclusive of ${rate}% GST. How much of this is GST?`,
            correct: rupees(tax),
            distractors: distractors(rupees(tax), [rupees((inclusive * rate) / 100), rupees(tax / 2), rupees(base), rupees((inclusive * rate) / (100 - rate))]),
            explanation: `Pre-tax price = ${rupees(inclusive)} ÷ ${1 + rate / 100} = ${rupees(base)}. GST = ${rupees(inclusive)} − ${rupees(base)} = ${rupees(tax)}. (Taking ${rate}% of the inclusive price overstates the tax.)`,
          };
        },
      },
      {
        kind: "static",
        id: "bm-03-q-date",
        difficulty: 1,
        prompt: "When was GST introduced in India?",
        options: ["1 July 2017", "1 April 2016", "8 November 2016", "1 January 2018"],
        answerIndex: 0,
        explanation: "GST came into force at midnight on 30 June–1 July 2017.",
      },
    ],
  },
  {
    id: "business-math-04",
    department: "business-math",
    chapter: "Cost Analysis",
    title: "Break-even Analysis",
    summary: "How many units must you sell before you stop losing money?",
    minutes: 11,
    blocks: [
      {
        type: "text",
        heading: "Fixed and variable costs",
        body: [
          "**Fixed costs** (rent, salaries) do not change with output. **Variable costs** (materials, packaging) rise with each unit. Each unit sold contributes **price − variable cost** — the **contribution margin** — towards covering fixed costs.",
          "The **break-even point** is where total revenue equals total cost and profit is zero.",
        ],
      },
      {
        type: "formula",
        label: "Break-even point",
        expr: "BEP (units) = Fixed costs ÷ (Price − Variable cost per unit)",
        note: "Units for a target profit = (Fixed costs + Target profit) ÷ contribution per unit.",
      },
      { type: "diagram", id: "breakeven", caption: "Revenue and total cost lines cross at the break-even point." },
      {
        type: "activity",
        activity: {
          kind: "calculator",
          id: "breakeven",
          title: "Break-even calculator",
          description: "Change price and costs to see how the break-even point moves.",
        },
      },
      { type: "takeaways", items: ["Contribution = price − variable cost.", "BEP = fixed costs ÷ contribution.", "Raising price or cutting variable cost lowers the BEP."] },
    ],
    questions: [
      {
        kind: "generated",
        id: "bm-04-bep",
        difficulty: 2,
        generate(rng) {
          const c = rng.pick([20, 25, 40, 50, 80, 100]);
          const v = rng.pick([30, 45, 60, 75, 120]);
          const q = rng.int(5, 50) * 100;
          const fixed = c * q;
          const price = v + c;
          const u = (n: number) => `${num(Math.round(n), 0)} units`;
          return {
            key: `${c}-${v}-${q}`,
            prompt: `A start-up has fixed costs of ${rupees(fixed)} per month. Each unit sells for ${rupees(price)} and costs ${rupees(v)} to make. How many units must it sell to break even?`,
            correct: u(q),
            distractors: distractors(u(q), [u(fixed / price), u(fixed / v), u(fixed / (price + v)), u(q * 2)]),
            explanation: `Contribution = ${rupees(price)} − ${rupees(v)} = ${rupees(c)}. BEP = ${rupees(fixed)} ÷ ${rupees(c)} = ${num(q, 0)} units.`,
          };
        },
      },
      {
        kind: "generated",
        id: "bm-04-target",
        difficulty: 3,
        generate(rng) {
          const c = rng.pick([25, 40, 50, 80]);
          const fixed = c * rng.int(10, 40) * 100;
          const target = c * rng.int(5, 20) * 100;
          const q = (fixed + target) / c;
          const u = (n: number) => `${num(Math.round(n), 0)} units`;
          return {
            key: `${c}-${fixed}-${target}`,
            prompt: `Fixed costs are ${rupees(fixed)} and each unit contributes ${rupees(c)}. How many units are needed to earn a profit of ${rupees(target)}?`,
            correct: u(q),
            distractors: distractors(u(q), [u(fixed / c), u(target / c), u((fixed + target) / (c * 2)), u(q + 100)]),
            explanation: `Units = (fixed + target) ÷ contribution = (${rupees(fixed)} + ${rupees(target)}) ÷ ${rupees(c)} = ${num(q, 0)}.`,
          };
        },
      },
    ],
  },
  {
    id: "business-math-05",
    department: "business-math",
    chapter: "Loans",
    title: "EMIs and Loan Amortisation",
    summary: "What you really pay on a home, car or education loan.",
    minutes: 12,
    blocks: [
      {
        type: "text",
        heading: "Equated monthly instalments",
        body: [
          "An **EMI** is a fixed monthly payment that covers interest on the outstanding balance plus part of the principal. Early EMIs are mostly interest; later ones are mostly principal.",
          "Banks quote an annual rate; the monthly rate is r = annual rate ÷ 12 ÷ 100.",
        ],
      },
      {
        type: "formula",
        label: "EMI formula",
        expr: "EMI = P · r · (1 + r)ⁿ / [(1 + r)ⁿ − 1]",
        note: "P = principal, r = monthly rate, n = number of months. Total interest = EMI × n − P.",
      },
      {
        type: "example",
        title: "Worked example",
        problem: "₹5,00,000 is borrowed at 12% p.a. for 5 years. Find the EMI.",
        steps: ["r = 0.01, n = 60, (1.01)⁶⁰ ≈ 1.8167.", "EMI = 5,00,000 × 0.01 × 1.8167 / 0.8167 ≈ ₹11,122."],
        answer: "≈ ₹11,122 per month; total interest ≈ ₹1,67,333.",
      },
      {
        type: "activity",
        activity: { kind: "calculator", id: "emi", title: "EMI calculator", description: "See how rate and tenure change your EMI and total interest." },
      },
      { type: "takeaways", items: ["Convert annual rates to monthly.", "Longer tenure → lower EMI but more total interest.", "A 'flat rate' understates the true cost of a loan."] },
    ],
    questions: [
      {
        kind: "generated",
        id: "bm-05-emi",
        difficulty: 3,
        generate(rng) {
          const p = rng.pick([100000, 200000, 300000, 500000, 800000, 1000000]);
          const rate = rng.pick([8, 9, 10, 12]);
          const months = rng.pick([12, 24, 36, 60]);
          const e = Math.round(emi(p, rate, months));
          return {
            key: `${p}-${rate}-${months}`,
            prompt: `What is the EMI (to the nearest rupee) on a loan of ${rupees(p)} at ${rate}% per annum for ${months} months?`,
            correct: rupees(e),
            distractors: distractors(rupees(e), [
              rupees(Math.round(p / months)),
              rupees(Math.round((p * (1 + (rate / 100) * (months / 12))) / months)),
              rupees(Math.round(emi(p, rate + 3, months))),
              rupees(Math.round(emi(p, rate, months / 2))),
            ]),
            explanation: `r = ${rate}/12/100 = ${num(rate / 1200, 5)}, n = ${months}. EMI = P·r·(1+r)ⁿ/((1+r)ⁿ − 1) ≈ ${rupees(e)}. Total interest ≈ ${rupees(e * months - p)}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "bm-05-total-interest",
        difficulty: 2,
        generate(rng) {
          const e = rng.pick([4500, 8000, 12500, 15000, 22000]);
          const months = rng.pick([24, 36, 48, 60]);
          const p = Math.round((e * months * rng.pick([0.8, 0.85, 0.9])) / 1000) * 1000;
          const interest = e * months - p;
          return {
            key: `${e}-${months}-${p}`,
            prompt: `A borrower repays a ${rupees(p)} loan with ${months} EMIs of ${rupees(e)}. How much interest do they pay in total?`,
            correct: rupees(interest),
            distractors: distractors(rupees(interest), [rupees(e * months), rupees(interest / months), rupees(p - e * 12), rupees(interest * 2)]),
            explanation: `Total paid = ${rupees(e)} × ${months} = ${rupees(e * months)}. Interest = ${rupees(e * months)} − ${rupees(p)} = ${rupees(interest)}.`,
          };
        },
      },
    ],
  },
  {
    id: "business-math-06",
    department: "business-math",
    chapter: "Accounting",
    title: "Depreciation: SLM and WDV",
    summary: "Spreading the cost of an asset over its useful life.",
    minutes: 10,
    blocks: [
      {
        type: "text",
        heading: "Two common methods",
        body: [
          "**Straight-line method (SLM):** an equal charge every year: (Cost − Residual value) ÷ Useful life.",
          "**Written-down value (WDV):** a fixed percentage of the *remaining* book value each year, so charges are larger early on. Book value after n years = Cost × (1 − d/100)ⁿ.",
        ],
      },
      {
        type: "example",
        title: "Worked example",
        problem: "A machine costs ₹2,00,000 and is depreciated at 20% p.a. on WDV. Find its book value after 2 years.",
        steps: ["Year 1: 2,00,000 × 0.8 = ₹1,60,000.", "Year 2: 1,60,000 × 0.8 = ₹1,28,000."],
        answer: "₹1,28,000 (SLM at 20% of cost would give ₹1,20,000).",
      },
      { type: "takeaways", items: ["SLM: equal annual charge.", "WDV: percentage of declining balance.", "WDV never reaches zero on its own."] },
    ],
    questions: [
      {
        kind: "generated",
        id: "bm-06-wdv",
        difficulty: 2,
        generate(rng) {
          const cost = rng.pick([50000, 100000, 200000, 250000, 400000, 500000]);
          const d = rng.pick([10, 20, 25]);
          const n = rng.pick([2, 3]);
          const bv = cost * (1 - d / 100) ** n;
          return {
            key: `${cost}-${d}-${n}`,
            prompt: `An asset costing ${rupees(cost)} is depreciated at ${d}% per annum on the written-down value. What is its book value after ${n} years?`,
            correct: rupees(bv),
            distractors: distractors(rupees(bv), [rupees(cost * (1 - (d * n) / 100)), rupees(cost * (1 - d / 100) ** (n - 1)), rupees(cost - bv), rupees(cost * (1 - d / 100) ** (n + 1))]),
            explanation: `Book value = ${rupees(cost)} × (1 − ${d / 100})^${n} = ${rupees(bv)}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "bm-06-slm",
        difficulty: 3,
        generate(rng) {
          const life = rng.pick([4, 5, 8, 10]);
          const annual = rng.pick([12000, 15000, 18000, 25000, 40000]);
          const residual = rng.pick([10000, 20000, 30000, 50000]);
          const cost = annual * life + residual;
          return {
            key: `${life}-${annual}-${residual}`,
            prompt: `A vehicle costs ${rupees(cost)}, has a residual value of ${rupees(residual)} and a useful life of ${life} years. What is the annual depreciation under the straight-line method?`,
            correct: rupees(annual),
            distractors: distractors(rupees(annual), [rupees(cost / life), rupees((cost + residual) / life), rupees(Math.round(residual / life)), rupees(annual * 2)]),
            explanation: `SLM charge = (${rupees(cost)} − ${rupees(residual)}) ÷ ${life} = ${rupees(annual)} per year.`,
          };
        },
      },
    ],
  },
];
