import type { Lesson } from "../types";
import { fraction, num } from "../format";
import { complex, distractors, paren, poly } from "./helpers";

export const advancedMathLessons: Lesson[] = [
  {
    id: "advanced-math-01",
    department: "advanced-math",
    chapter: "Calculus",
    title: "Derivatives: Rates of Change",
    summary: "The derivative as the slope of a tangent, and the rules that make it fast to compute.",
    minutes: 13,
    blocks: [
      {
        type: "text",
        heading: "From secant to tangent",
        body: [
          "The average rate of change of f between x and x + h is the slope of a **secant** line: (f(x + h) − f(x)) / h. Letting h shrink to zero gives the **instantaneous** rate of change — the slope of the **tangent** line.",
        ],
      },
      { type: "formula", label: "Definition of the derivative", expr: "f′(x) = lim_(h→0) [f(x + h) − f(x)] / h" },
      { type: "diagram", id: "tangent", caption: "As h → 0 the secant through (x, f(x)) and (x + h, f(x + h)) rotates into the tangent." },
      {
        type: "formula",
        label: "Core rules",
        expr: "d/dx xⁿ = n·xⁿ⁻¹    (uv)′ = u′v + uv′    d/dx f(g(x)) = f′(g(x))·g′(x)",
        note: "Power rule, product rule and chain rule. Together they differentiate every polynomial and most elementary functions.",
      },
      {
        type: "example",
        title: "Worked example — chain rule",
        problem: "Differentiate y = (3x + 1)⁴ and evaluate at x = 1.",
        steps: [
          "Outer function u⁴ with u = 3x + 1; inner derivative u′ = 3.",
          "dy/dx = 4(3x + 1)³ · 3 = 12(3x + 1)³.",
          "At x = 1: 12 × 4³ = 12 × 64 = 768.",
        ],
        answer: "dy/dx = 12(3x + 1)³, which equals 768 at x = 1.",
      },
      {
        type: "activity",
        activity: {
          kind: "calculator",
          id: "derivative",
          title: "Secant-to-tangent explorer",
          description: "For f(x) = x², shrink h and watch the secant slope approach the derivative 2x.",
        },
      },
      {
        type: "takeaways",
        items: [
          "The derivative is the limit of secant slopes.",
          "Power, product and chain rules cover most calculations.",
          "Forgetting the inner derivative is the most common chain-rule error.",
        ],
      },
    ],
    questions: [
      {
        kind: "generated",
        id: "am-01-power",
        difficulty: 2,
        generate(rng) {
          const a = rng.int(2, 6);
          const n = rng.int(2, 4);
          const b = rng.pick([-5, -4, -3, -2, 2, 3, 4, 5]);
          const k = rng.int(1, 3);
          const correct = a * n * k ** (n - 1) + b;
          return {
            key: `${a}-${n}-${b}-${k}`,
            prompt: `If f(x) = ${poly([[a, n], [b, 1]])}, what is f′(${k})?`,
            correct: `${correct}`,
            distractors: distractors(`${correct}`, [
              `${a * k ** n + b * k}`,
              `${a * n * k ** (n - 1)}`,
              `${a * (n - 1) * k ** (n - 1) + b}`,
              `${a * n * k ** n + b}`,
              `${correct + 2 * Math.abs(b)}`,
            ]),
            explanation: `By the power rule f′(x) = ${poly([[a * n, n - 1], [b, 0]])}. So f′(${k}) = ${a * n}·${k}${n - 1 > 1 ? `^${n - 1}` : ""} ${b < 0 ? "−" : "+"} ${Math.abs(b)} = ${correct}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "am-01-chain",
        difficulty: 3,
        generate(rng) {
          const a = rng.int(2, 4);
          const b = rng.int(1, 3);
          const n = rng.int(3, 4);
          const k = rng.int(0, 2);
          const inner = a * k + b;
          const correct = n * a * inner ** (n - 1);
          return {
            key: `${a}-${b}-${n}-${k}`,
            prompt: `Let y = (${a}x + ${b})${n === 3 ? "³" : "⁴"}. What is dy/dx at x = ${k}?`,
            correct: `${correct}`,
            distractors: distractors(`${correct}`, [
              `${n * inner ** (n - 1)}`,
              `${a * inner ** (n - 1)}`,
              `${n * a * inner ** n}`,
              `${inner ** n}`,
              `${(n - 1) * a * inner ** (n - 1)}`,
            ]),
            explanation: `Chain rule: dy/dx = ${n}(${a}x + ${b})^${n - 1} · ${a}. At x = ${k} the inner value is ${inner}, so dy/dx = ${n} × ${inner}^${n - 1} × ${a} = ${correct}.`,
          };
        },
      },
      {
        kind: "static",
        id: "am-01-q-product",
        difficulty: 1,
        prompt: "What is the derivative of x²·sin x?",
        options: ["2x sin x + x² cos x", "2x cos x", "2x sin x − x² cos x", "x² cos x"],
        answerIndex: 0,
        explanation: "Product rule: (x²)′ sin x + x² (sin x)′ = 2x sin x + x² cos x.",
      },
    ],
  },
  {
    id: "advanced-math-02",
    department: "advanced-math",
    chapter: "Calculus",
    title: "Definite Integrals and Area",
    summary: "Integration as accumulated change, and the theorem that links it to differentiation.",
    minutes: 12,
    blocks: [
      {
        type: "text",
        heading: "The Fundamental Theorem of Calculus",
        body: [
          "A definite integral ∫ₐᵇ f(x) dx is the limit of Riemann sums — the signed area between the curve and the x-axis from a to b.",
          "The **Fundamental Theorem of Calculus** says that if F′ = f, then ∫ₐᵇ f(x) dx = F(b) − F(a). Finding areas becomes a matter of finding antiderivatives.",
        ],
      },
      {
        type: "formula",
        label: "Power rule for integration",
        expr: "∫ xⁿ dx = xⁿ⁺¹ / (n + 1) + C,   n ≠ −1",
        note: "For n = −1, ∫ (1/x) dx = ln|x| + C.",
      },
      {
        type: "example",
        title: "Worked example",
        problem: "Evaluate ∫₀² (3x² + 4) dx.",
        steps: ["An antiderivative is F(x) = x³ + 4x.", "F(2) − F(0) = (8 + 8) − 0 = 16."],
        answer: "16 square units.",
      },
      {
        type: "activity",
        activity: {
          kind: "selfcheck",
          prompt: "∫₀¹ x³ dx equals…",
          options: ["1/4", "1/3", "3", "1"],
          answerIndex: 0,
          explanation: "[x⁴/4]₀¹ = 1/4.",
        },
      },
      {
        type: "takeaways",
        items: [
          "Definite integral = signed area = F(b) − F(a).",
          "Raise the power by one and divide by the new power.",
          "Area below the x-axis counts as negative.",
        ],
      },
    ],
    questions: [
      {
        kind: "generated",
        id: "am-02-poly",
        difficulty: 2,
        generate(rng) {
          const c = rng.pick([3, 6, 9]);
          const b = rng.int(1, 4);
          const d = rng.int(1, 5);
          const correct = (c * b ** 3) / 3 + d * b;
          return {
            key: `${c}-${b}-${d}`,
            prompt: `Evaluate ∫₀^${b} (${c}x² + ${d}) dx.`,
            correct: `${correct}`,
            distractors: distractors(`${correct}`, [
              `${c * b ** 3 + d * b}`,
              `${(c * b ** 3) / 3}`,
              `${(c * b ** 2) / 2 + d * b}`,
              `${2 * c * b}`,
              `${correct + d}`,
            ]),
            explanation: `An antiderivative is ${c / 3 === 1 ? "" : c / 3}x³ + ${d}x. Evaluating from 0 to ${b}: ${c / 3}·${b ** 3} + ${d}·${b} = ${correct}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "am-02-area",
        difficulty: 3,
        generate(rng) {
          // area enclosed between y = kx and y = x² : ∫0^k (kx − x²) dx = k³/6
          const k = rng.pick([2, 3, 4, 6]);
          const area = k ** 3 / 6;
          const f = (n: number, d: number) => fraction(n, d);
          return {
            key: `${k}`,
            prompt: `Find the area enclosed between the line y = ${k}x and the parabola y = x².`,
            correct: f(k ** 3, 6),
            distractors: distractors(f(k ** 3, 6), [f(k ** 3, 3), f(k ** 3, 2), f(k ** 2, 2), f(k ** 3, 12), f(k ** 3 * 5, 6)]),
            explanation: `They meet at x = 0 and x = ${k}. Area = ∫₀^${k} (${k}x − x²) dx = ${k}³/2 − ${k}³/3 = ${k}³/6 = ${num(area)}.`,
          };
        },
      },
    ],
  },
  {
    id: "advanced-math-03",
    department: "advanced-math",
    chapter: "Linear Algebra",
    title: "Matrices and Determinants",
    summary: "Determinants measure how a linear map scales area — and tell you when a system has a unique solution.",
    minutes: 12,
    blocks: [
      {
        type: "text",
        heading: "What a determinant means",
        body: [
          "A 2 × 2 matrix transforms the unit square into a parallelogram. The **determinant** is that parallelogram's signed area. A negative determinant means orientation is flipped; a zero determinant means the plane collapses onto a line.",
          "A square matrix is **invertible** exactly when its determinant is non-zero. For a linear system Ax = b, det A ≠ 0 guarantees a unique solution.",
        ],
      },
      {
        type: "formula",
        label: "2 × 2 determinant and inverse",
        expr: "det [[a, b], [c, d]] = ad − bc      A⁻¹ = (1/det A) · [[d, −b], [−c, a]]",
      },
      {
        type: "formula",
        label: "Useful properties",
        expr: "det(AB) = det A · det B      det(kA) = kⁿ det A  (A is n × n)      det(Aᵀ) = det A",
      },
      {
        type: "example",
        title: "Worked example",
        problem: "Find det A and A⁻¹ for A = [[4, 7], [2, 6]].",
        steps: ["det A = 4·6 − 7·2 = 24 − 14 = 10.", "A⁻¹ = (1/10)·[[6, −7], [−2, 4]] = [[0.6, −0.7], [−0.2, 0.4]]."],
        answer: "det A = 10; A⁻¹ = [[0.6, −0.7], [−0.2, 0.4]].",
      },
      {
        type: "takeaways",
        items: [
          "Determinant = signed area (or volume) scale factor.",
          "det = 0 ⇔ not invertible.",
          "For n × n matrices, scaling by k multiplies det by kⁿ.",
        ],
      },
    ],
    questions: [
      {
        kind: "generated",
        id: "am-03-det2",
        difficulty: 2,
        generate(rng) {
          const a = rng.int(-4, 9);
          const b = rng.int(-4, 9);
          const c = rng.int(-4, 9);
          const d = rng.int(-4, 9);
          const correct = a * d - b * c;
          return {
            key: `${a}-${b}-${c}-${d}`,
            prompt: `What is the determinant of the matrix [[${a}, ${b}], [${c}, ${d}]]?`,
            correct: `${correct}`,
            distractors: distractors(`${correct}`, [
              `${a * d + b * c}`,
              `${b * c - a * d}`,
              `${a * c - b * d}`,
              `${a * b - c * d}`,
              `${correct + 1}`,
            ]),
            explanation: `det = ad − bc = ${paren(a)}${paren(d)} − ${paren(b)}${paren(c)} = ${paren(a * d)} − ${paren(b * c)} = ${correct}.`.replace(/-/g, "−"),
          };
        },
      },
      {
        kind: "generated",
        id: "am-03-scale",
        difficulty: 3,
        generate(rng) {
          const n = rng.pick([2, 3]);
          const k = rng.pick([2, 3, -2]);
          const det = rng.pick([-3, 2, 4, 5, 7]);
          const correct = k ** n * det;
          return {
            key: `${n}-${k}-${det}`,
            prompt: `A is a ${n} × ${n} matrix with det A = ${det}. What is det(${k}A)?`,
            correct: `${correct}`,
            distractors: distractors(`${correct}`, [`${k * det}`, `${k ** 2 * det === correct ? k ** 4 * det : k ** 2 * det}`, `${det + k}`, `${-correct}`, `${k ** (n + 1) * det}`]),
            explanation: `Each of the ${n} rows is multiplied by ${k}, so det(${k}A) = (${k})^${n} · ${det} = ${correct}.`,
          };
        },
      },
      {
        kind: "static",
        id: "am-03-q-singular",
        difficulty: 1,
        prompt: "For which value of k is the matrix [[2, k], [3, 6]] singular (non-invertible)?",
        options: ["4", "9", "3", "−4"],
        answerIndex: 0,
        explanation: "Singular when det = 0: 2·6 − 3k = 0 ⇒ k = 4.",
        verify: () => 2 * 6 - 3 * 4 === 0,
      },
    ],
  },
  {
    id: "advanced-math-04",
    department: "advanced-math",
    chapter: "Probability",
    title: "Conditional Probability and Bayes' Theorem",
    summary: "Updating beliefs with evidence — and why a positive test is often less alarming than it looks.",
    minutes: 13,
    blocks: [
      {
        type: "text",
        heading: "Conditioning",
        body: [
          "P(A | B) is the probability of A given that B has occurred. It restricts the sample space to B: **P(A | B) = P(A ∩ B) / P(B)**.",
          "Drawing **without replacement** changes the conditional probabilities at each step, so the multiplication rule becomes P(A ∩ B) = P(A) · P(B | A).",
        ],
      },
      {
        type: "formula",
        label: "Bayes' theorem",
        expr: "P(A | B) = P(B | A) · P(A) / P(B)",
        note: "Expand P(B) with the law of total probability: P(B) = P(B | A)P(A) + P(B | Aᶜ)P(Aᶜ).",
      },
      {
        type: "example",
        title: "Worked example — the base-rate fallacy",
        problem:
          "A disease affects 1% of people. A test detects it 90% of the time and gives a false positive 9% of the time. If you test positive, what is the probability you have the disease?",
        steps: [
          "P(D) = 0.01, P(+ | D) = 0.90, P(+ | not D) = 0.09.",
          "P(+) = 0.90 × 0.01 + 0.09 × 0.99 = 0.009 + 0.0891 = 0.0981.",
          "P(D | +) = 0.009 / 0.0981 ≈ 0.092.",
        ],
        answer: "Only about 9% — because the disease is rare, most positives are false positives.",
      },
      {
        type: "takeaways",
        items: [
          "Conditioning shrinks the sample space.",
          "Without replacement, the second draw depends on the first.",
          "Always account for base rates when interpreting tests.",
        ],
      },
    ],
    questions: [
      {
        kind: "generated",
        id: "am-04-draw",
        difficulty: 2,
        generate(rng) {
          const r = rng.int(3, 7);
          const b = rng.int(2, 6);
          const n = r + b;
          const correct = fraction(r * (r - 1), n * (n - 1));
          return {
            key: `${r}-${b}`,
            prompt: `A bag holds ${r} red and ${b} blue marbles. Two are drawn at random without replacement. What is the probability that both are red?`,
            correct,
            distractors: distractors(correct, [
              fraction(r * r, n * n),
              fraction(r, n),
              fraction(r - 1, n - 1),
              fraction(2 * r * b, n * (n - 1)),
              fraction(r * (r - 1), n * n),
            ]),
            explanation: `P = (${r}/${n}) × (${r - 1}/${n - 1}) = ${r * (r - 1)}/${n * (n - 1)} = ${correct}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "am-04-bayes",
        difficulty: 3,
        generate(rng) {
          // Two machines: A makes p% of items with defect rate da%, B makes the rest with defect rate db%.
          const p = rng.pick([40, 50, 60, 70]);
          const da = rng.pick([1, 2, 3, 4]);
          const db = rng.pick([1, 2, 3, 5].filter((x) => x !== da));
          const num1 = p * da;
          const den = p * da + (100 - p) * db;
          const correct = fraction(num1, den);
          return {
            key: `${p}-${da}-${db}`,
            prompt: `Machine A makes ${p}% of a factory's output with a ${da}% defect rate; machine B makes the rest with a ${db}% defect rate. A randomly chosen item is defective. What is the probability it came from machine A?`,
            correct,
            distractors: distractors(correct, [
              fraction(p, 100),
              fraction(da, da + db),
              fraction((100 - p) * db, den),
              fraction(p * da, 10000),
            ]),
            explanation: `P(A | defect) = (${p}% × ${da}%) / (${p}% × ${da}% + ${100 - p}% × ${db}%) = ${num1}/${den} = ${correct}.`,
          };
        },
      },
      {
        kind: "static",
        id: "am-04-q-dice",
        difficulty: 1,
        prompt: "Two fair dice are rolled. Given that the sum is 8, what is the probability that both dice show the same number?",
        options: ["1/5", "1/6", "1/36", "5/36"],
        answerIndex: 0,
        explanation: "Sum 8 arises from (2,6), (3,5), (4,4), (5,3), (6,2): 5 outcomes, one of which is a double. P = 1/5.",
        verify: () => {
          let total = 0;
          let doubles = 0;
          for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b === 8) { total++; if (a === b) doubles++; }
          return total === 5 && doubles === 1;
        },
      },
    ],
  },
  {
    id: "advanced-math-05",
    department: "advanced-math",
    chapter: "Algebra",
    title: "Complex Numbers",
    summary: "Extending the number line into a plane, where every polynomial has a root.",
    minutes: 12,
    blocks: [
      {
        type: "text",
        heading: "The Argand plane",
        body: [
          "A complex number z = a + bi has real part a and imaginary part b, with **i² = −1**. Plotting (a, b) gives the **Argand diagram**.",
          "The **modulus** |z| = √(a² + b²) is the distance from the origin; the **argument** arg z is the angle with the positive real axis. The **conjugate** z̄ = a − bi reflects z in the real axis, and z·z̄ = |z|².",
        ],
      },
      { type: "diagram", id: "unit-circle-complex", caption: "z = 3 + 4i on the Argand plane: |z| = 5." },
      {
        type: "formula",
        label: "Multiplication and polar form",
        expr: "(a + bi)(c + di) = (ac − bd) + (ad + bc)i      z = r(cos θ + i sin θ)",
        note: "In polar form, moduli multiply and arguments add. De Moivre: (cos θ + i sin θ)ⁿ = cos nθ + i sin nθ.",
      },
      {
        type: "example",
        title: "Worked example",
        problem: "Compute (2 + 3i)(4 − i).",
        steps: ["Real part: 2·4 − 3·(−1) = 8 + 3 = 11.", "Imaginary part: 2·(−1) + 3·4 = −2 + 12 = 10."],
        answer: "11 + 10i.",
      },
      {
        type: "takeaways",
        items: ["i² = −1.", "|z| is a distance; arg z is an angle.", "Multiply moduli, add arguments."],
      },
    ],
    questions: [
      {
        kind: "generated",
        id: "am-05-modulus",
        difficulty: 2,
        generate(rng) {
          const [x, y, h] = rng.pick([
            [3, 4, 5],
            [5, 12, 13],
            [8, 15, 17],
            [6, 8, 10],
            [7, 24, 25],
            [9, 12, 15],
          ] as const);
          const swap = rng.next() < 0.5;
          const a = (swap ? y : x) * (rng.next() < 0.5 ? -1 : 1);
          const b = (swap ? x : y) * (rng.next() < 0.5 ? -1 : 1);
          return {
            key: `${a}-${b}`,
            prompt: `What is the modulus of z = ${complex(a, b)}?`,
            correct: `${h}`,
            distractors: distractors(`${h}`, [`${x + y}`, `${h * h}`, `${Math.abs(y - x)}`, `${h + 1}`]),
            explanation: `|z| = √(${a}² + ${b}²) = √(${a * a} + ${b * b}) = √${h * h} = ${h}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "am-05-product",
        difficulty: 3,
        generate(rng) {
          const a = rng.int(1, 5);
          const b = rng.pick([-4, -3, -2, 2, 3, 4]);
          const c = rng.int(1, 5);
          const d = rng.pick([-3, -2, -1, 1, 2, 3]);
          const re = a * c - b * d;
          const im = a * d + b * c;
          const correct = complex(re, im);
          return {
            key: `${a}-${b}-${c}-${d}`,
            prompt: `Compute (${complex(a, b)})(${complex(c, d)}).`,
            correct,
            distractors: distractors(correct, [
              complex(a * c + b * d, im),
              complex(a * c, b * d),
              complex(re, a * d - b * c),
              complex(a * c + b * d, a * d - b * c),
              complex(re + 1, im),
            ]),
            explanation: `Real part: ac − bd = ${a * c} − ${paren(b * d)} = ${re}. Imaginary part: ad + bc = ${a * d} + ${paren(b * c)} = ${im}. Result: ${correct}.`.replace(/-/g, "−"),
          };
        },
      },
      {
        kind: "static",
        id: "am-05-q-ipower",
        difficulty: 1,
        prompt: "What is i²⁰²⁶?",
        options: ["−1", "1", "i", "−i"],
        answerIndex: 0,
        explanation: "Powers of i cycle with period 4. 2026 = 4 × 506 + 2, so i²⁰²⁶ = i² = −1.",
        verify: () => 2026 % 4 === 2,
      },
    ],
  },
  {
    id: "advanced-math-06",
    department: "advanced-math",
    chapter: "Sequences & Series",
    title: "Geometric Series and Convergence",
    summary: "Sums that grow, sums that settle, and the ratio that decides which.",
    minutes: 11,
    blocks: [
      {
        type: "text",
        heading: "Geometric progressions",
        body: [
          "A geometric progression multiplies by a constant ratio r each step: a, ar, ar², … The n-th term is **arⁿ⁻¹**.",
          "If |r| < 1, the terms shrink fast enough for the infinite sum to **converge**. Otherwise it diverges (except the trivial a = 0).",
        ],
      },
      {
        type: "formula",
        label: "Sums",
        expr: "Sₙ = a(rⁿ − 1)/(r − 1)  (r ≠ 1)      S∞ = a/(1 − r)  (|r| < 1)",
      },
      {
        type: "example",
        title: "Worked example — a recurring decimal",
        problem: "Write 0.727272… as a fraction.",
        steps: ["0.72 + 0.0072 + … is geometric with a = 72/100, r = 1/100.", "S∞ = (72/100)/(1 − 1/100) = 72/99 = 8/11."],
        answer: "8/11.",
      },
      {
        type: "activity",
        activity: {
          kind: "selfcheck",
          prompt: "Does 1 + 1/2 + 1/3 + 1/4 + … converge?",
          options: ["No — the harmonic series diverges", "Yes, to 2", "Yes, to ln 2", "Yes, to π²/6"],
          answerIndex: 0,
          explanation: "The harmonic series diverges, even though its terms tend to 0. (∑1/n² = π²/6 converges.)",
        },
      },
      {
        type: "takeaways",
        items: ["n-th term arⁿ⁻¹.", "Finite sum a(rⁿ − 1)/(r − 1).", "Infinite sum a/(1 − r) only when |r| < 1."],
      },
    ],
    questions: [
      {
        kind: "generated",
        id: "am-06-gp-sum",
        difficulty: 2,
        generate(rng) {
          const a = rng.int(1, 5);
          const r = rng.pick([2, 3]);
          const n = rng.int(4, 6);
          const sum = (k: number) => (a * (r ** k - 1)) / (r - 1);
          const correct = sum(n);
          const terms = [a, a * r, a * r * r].join(", ");
          return {
            key: `${a}-${r}-${n}`,
            prompt: `Find the sum of the first ${n} terms of the geometric progression ${terms}, …`,
            correct: `${correct}`,
            distractors: distractors(`${correct}`, [`${a * r ** n}`, `${a * r ** (n - 1)}`, `${sum(n + 1)}`, `${sum(n - 1)}`]),
            explanation: `a = ${a}, r = ${r}: Sₙ = ${a}(${r}^${n} − 1)/(${r} − 1) = ${a}(${r ** n - 1})/${r - 1} = ${correct}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "am-06-infinite",
        difficulty: 3,
        generate(rng) {
          const a = rng.pick([6, 8, 12, 18, 24, 30]);
          const [rn, rd] = rng.pick([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4]] as const);
          const sign = rng.next() < 0.3 ? -1 : 1;
          const n = a * rd;
          const d = rd - sign * rn; // a / (1 - r) = a·rd / (rd − sign·rn)
          const correct = fraction(n, d);
          const second = fraction(sign * a * rn, rd);
          return {
            key: `${a}-${sign * rn}/${rd}`,
            prompt: `Find the sum to infinity of the series ${a} ${sign < 0 ? "−" : "+"} ${second.replace("-", "")} + … with common ratio ${sign < 0 ? "−" : ""}${rn}/${rd}.`,
            correct,
            distractors: distractors(correct, [
              fraction(a * rd, rd + sign * rn),
              fraction(a * rn, rd - sign * rn),
              fraction(a * rd, rn),
              `${a * 2}`,
              fraction(a * (rd + 1), rd),
            ]),
            explanation: `S∞ = a/(1 − r) = ${a}/(1 − (${sign < 0 ? "−" : ""}${rn}/${rd})) = ${a}·${rd}/${d} = ${correct}.`,
          };
        },
      },
    ],
  },
];
