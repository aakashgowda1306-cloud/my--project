import type { Lesson } from "../types";
import { num, rupees } from "../format";
import { distractors, signedPct } from "./helpers";

export const everydayMathLessons: Lesson[] = [
  {
    id: "everyday-math-01",
    department: "everyday-math",
    chapter: "Percentages",
    title: "Successive Percentage Change",
    summary: "Why a 20% rise followed by a 20% fall leaves you worse off.",
    minutes: 10,
    blocks: [
      {
        type: "text",
        heading: "Percentages multiply, they don't add",
        body: [
          "A change of x% multiplies a quantity by (1 + x/100). Two successive changes therefore multiply: (1 + x/100)(1 + y/100). Use negative values for decreases.",
          "Expanding gives a quick mental shortcut for the **net percentage change**.",
        ],
      },
      {
        type: "formula",
        label: "Net effect of successive changes x% and y%",
        expr: "net % = x + y + (x·y)/100",
        note: "Example: +20% then −20% gives 20 − 20 − 400/100 = −4%, a 4% decrease.",
      },
      {
        type: "example",
        title: "Worked example — reversing a percentage",
        problem: "After a 25% price rise, a phone costs ₹30,000. What was the original price?",
        steps: ["New price = 1.25 × original.", "Original = 30,000 ÷ 1.25 = ₹24,000.", "Note: subtracting 25% of 30,000 (giving ₹22,500) is wrong."],
        answer: "₹24,000.",
      },
      {
        type: "activity",
        activity: {
          kind: "calculator",
          id: "successive-percent",
          title: "Successive change calculator",
          description: "Apply two percentage changes in a row and compare with the naive sum.",
        },
      },
      {
        type: "takeaways",
        items: [
          "Successive changes multiply.",
          "Equal rise and fall always gives a net decrease of x²/100 %.",
          "To reverse a change, divide by the multiplier — don't subtract the percentage.",
        ],
      },
    ],
    questions: [
      {
        kind: "generated",
        id: "em-01-successive",
        difficulty: 2,
        generate(rng) {
          const x = rng.pick([10, 15, 20, 25, 30, 40, 50]);
          const y = -rng.pick([10, 20, 25, 30, 40]);
          const net = x + y + (x * y) / 100;
          const correct = signedPct(net);
          return {
            key: `${x}-${y}`,
            prompt: `A share price rises by ${x}% and then falls by ${-y}%. What is the overall change?`,
            correct,
            distractors: distractors(correct, [
              signedPct(x + y),
              signedPct(x + y - (x * y) / 100),
              signedPct((x * y) / 100),
              signedPct(-net),
            ]),
            explanation: `Net = ${x} + (${y}) + (${x} × ${y})/100 = ${num(net)}%, i.e. a ${correct}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "em-01-reverse",
        difficulty: 3,
        generate(rng) {
          const original = rng.pick([400, 500, 600, 800, 1200, 1600, 2000, 2400]) * 10;
          const p = rng.pick([20, 25, 40, 60]);
          const after = (original * (100 + p)) / 100;
          return {
            key: `${original}-${p}`,
            prompt: `After a ${p}% increase, the price of a laptop is ${rupees(after)}. What was the price before the increase?`,
            correct: rupees(original),
            distractors: distractors(rupees(original), [
              rupees(after - (after * p) / 100),
              rupees(after * (1 - p / 200)),
              rupees(original - (original * p) / 100),
              rupees(after - p * 100),
            ]),
            explanation: `Original × ${1 + p / 100} = ${rupees(after)}, so original = ${rupees(after)} ÷ ${1 + p / 100} = ${rupees(original)}.`,
          };
        },
      },
      {
        kind: "static",
        id: "em-01-q-population",
        difficulty: 1,
        prompt: "A town's population of 50,000 grows by 10% each year. What will it be after 2 years?",
        options: ["60,500", "60,000", "55,000", "61,000"],
        answerIndex: 0,
        explanation: "50,000 × 1.1 × 1.1 = 60,500 (growth compounds; it is not 2 × 10% = 20%).",
        verify: () => Math.round(50000 * 1.1 * 1.1) === 60500,
      },
    ],
  },
  {
    id: "everyday-math-02",
    department: "everyday-math",
    chapter: "Ratio & Proportion",
    title: "Ratios, Shares and Unit Prices",
    summary: "Splitting fairly and shopping smartly with proportional reasoning.",
    minutes: 9,
    blocks: [
      {
        type: "text",
        heading: "Dividing in a ratio",
        body: [
          "To divide an amount in the ratio a : b : c, split it into a + b + c equal **parts**. Each share is its number of parts multiplied by the value of one part.",
          "To compare offers, convert to a **unit rate** — price per gram, per litre, per item — then compare like with like.",
        ],
      },
      {
        type: "example",
        title: "Worked example",
        problem: "₹9,000 is shared among Asha, Bala and Chitra in the ratio 2 : 3 : 4. How much does Chitra get?",
        steps: ["Total parts = 2 + 3 + 4 = 9.", "One part = 9,000 ÷ 9 = ₹1,000.", "Chitra: 4 × 1,000 = ₹4,000."],
        answer: "₹4,000.",
      },
      {
        type: "facts",
        items: [
          "If a : b = 2 : 3 and b : c = 4 : 5, scale to a common b: a : b : c = 8 : 12 : 15.",
          "Direct proportion: y = kx. Inverse proportion: xy = k.",
        ],
      },
      { type: "takeaways", items: ["Find the value of one part.", "Compare offers by unit price.", "Combine ratios by matching the shared term."] },
    ],
    questions: [
      {
        kind: "generated",
        id: "em-02-share",
        difficulty: 2,
        generate(rng) {
          const a = rng.int(1, 4);
          const b = rng.int(2, 5);
          const c = rng.int(3, 7);
          const part = rng.pick([150, 200, 250, 400, 500, 750]);
          const total = (a + b + c) * part;
          const correct = rupees(b * part);
          return {
            key: `${a}-${b}-${c}-${part}`,
            prompt: `${rupees(total)} is divided among three partners in the ratio ${a} : ${b} : ${c}. What is the second partner's share?`,
            correct,
            distractors: distractors(correct, [
              rupees(a * part),
              rupees(c * part),
              rupees(Math.round(total / 3)),
              rupees(Math.round((total * b) / (a + c))),
              rupees((b + 1) * part),
            ]),
            explanation: `Total parts = ${a + b + c}; one part = ${rupees(total)} ÷ ${a + b + c} = ${rupees(part)}; second share = ${b} × ${rupees(part)} = ${correct}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "em-02-best-buy",
        difficulty: 3,
        generate(rng) {
          // Four packs; exactly one strictly cheapest per 100 g.
          const sizes = [200, 500, 750, 1000];
          const base = rng.pick([40, 48, 60, 72]); // ₹ per 100 g baseline
          const factors = [1.0, 0.94, 0.97, 1.03].map((f) => f + rng.int(-1, 1) * 0.005);
          const packs = sizes.map((s, i) => ({ s, price: Math.round((base * factors[i] * s) / 100) }));
          const per = packs.map((p) => p.price / p.s);
          const best = per.indexOf(Math.min(...per));
          const sorted = [...per].sort((x, y) => x - y);
          if (sorted[1] - sorted[0] < 0.0005) throw new Error("tie");
          const label = (i: number) => `${packs[i].s} g for ${rupees(packs[i].price)}`;
          const others = packs.map((_, i) => i).filter((i) => i !== best);
          return {
            key: packs.map((p) => `${p.s}:${p.price}`).join("|"),
            prompt: `Which pack of rice offers the best value for money?`,
            correct: label(best),
            distractors: [label(others[0]), label(others[1]), label(others[2])],
            explanation: `Price per 100 g: ${packs.map((p) => `${p.s} g → ${rupees(Math.round((p.price / p.s) * 10000) / 100)}`).join("; ")}. The lowest is ${label(best)}.`,
          };
        },
      },
    ],
  },
  {
    id: "everyday-math-03",
    department: "everyday-math",
    chapter: "Time, Speed & Distance",
    title: "Average Speed and Relative Motion",
    summary: "Why average speed is not the average of the speeds, and how trains pass each other.",
    minutes: 11,
    blocks: [
      {
        type: "text",
        heading: "Average speed",
        body: [
          "Average speed = **total distance ÷ total time**. When equal distances are covered at speeds a and b, the time spent at the slower speed is longer, so the average is the **harmonic mean** 2ab/(a + b), not (a + b)/2.",
          "To convert km/h to m/s, multiply by **5/18**; to convert m/s to km/h, multiply by 18/5.",
        ],
      },
      {
        type: "formula",
        label: "Relative speed",
        expr: "opposite directions: v₁ + v₂      same direction: |v₁ − v₂|",
        note: "Time for two trains to pass = (sum of lengths) ÷ relative speed.",
      },
      {
        type: "example",
        title: "Worked example",
        problem: "A car goes from A to B at 40 km/h and returns at 60 km/h. What is its average speed?",
        steps: ["2ab/(a + b) = 2 × 40 × 60 / 100", "= 4800/100 = 48 km/h"],
        answer: "48 km/h (not 50 km/h).",
      },
      { type: "takeaways", items: ["Average speed uses total time.", "Equal distances → harmonic mean.", "Convert units before dividing."] },
    ],
    questions: [
      {
        kind: "generated",
        id: "em-03-avg",
        difficulty: 2,
        generate(rng) {
          const [a, b] = rng.pick([[40, 60], [30, 60], [36, 45], [20, 30], [45, 90], [60, 90], [48, 80], [30, 70], [60, 40]] as const);
          const avg = (2 * a * b) / (a + b);
          const u = (n: number) => `${num(n)} km/h`;
          return {
            key: `${a}-${b}`,
            prompt: `A cyclist rides to a village at ${a} km/h and returns along the same road at ${b} km/h. What is the average speed for the round trip?`,
            correct: u(avg),
            distractors: distractors(u(avg), [u((a + b) / 2), u(Math.sqrt(a * b)), u(Math.abs(b - a)), u(avg + 2)]),
            explanation: `For equal distances, average speed = 2ab/(a + b) = 2 × ${a} × ${b} / ${a + b} = ${num(avg)} km/h.`,
          };
        },
      },
      {
        kind: "generated",
        id: "em-03-trains",
        difficulty: 3,
        generate(rng) {
          const rel = rng.pick([54, 72, 90, 108]); // km/h → 15, 20, 25, 30 m/s
          const v1 = rng.int(Math.round(rel * 0.35), Math.round(rel * 0.65));
          const v2 = rel - v1;
          const ms = (rel * 5) / 18;
          const t = rng.int(8, 18);
          const total = ms * t;
          const l1 = Math.round(total * rng.pick([0.4, 0.45, 0.5, 0.55]) / 10) * 10;
          const l2 = total - l1;
          if (l2 <= 0) throw new Error("bad");
          const s = (n: number) => `${num(n)} s`;
          return {
            key: `${v1}-${v2}-${l1}-${l2}`,
            prompt: `Trains of length ${l1} m and ${l2} m run on parallel tracks in opposite directions at ${v1} km/h and ${v2} km/h. How long do they take to pass each other completely?`,
            correct: s(t),
            distractors: distractors(s(t), [
              s(total / rel),
              s(Math.abs(v1 - v2) === 0 ? t * 2 : total / ((Math.abs(v1 - v2) * 5) / 18)),
              s(l1 / ms),
              s(t * 2),
              s(t + 3),
            ]),
            explanation: `Relative speed = ${v1} + ${v2} = ${rel} km/h = ${rel} × 5/18 = ${num(ms)} m/s. Distance = ${l1} + ${l2} = ${total} m. Time = ${total}/${num(ms)} = ${t} s.`,
          };
        },
      },
    ],
  },
  {
    id: "everyday-math-04",
    department: "everyday-math",
    chapter: "Work & Time",
    title: "Work, Pipes and Cisterns",
    summary: "Turn 'days to finish' into 'work per day' and the problems add up.",
    minutes: 10,
    blocks: [
      {
        type: "text",
        heading: "Think in rates",
        body: [
          "If A finishes a job in a days, A does **1/a of the job per day**. Rates add when people work together: (1/a + 1/b) per day, so together they need **ab/(a + b)** days.",
          "A pipe that empties a tank counts as negative work: a filling pipe (a hours) and an emptying pipe (b hours, b > a) together fill the tank in ab/(b − a) hours.",
        ],
      },
      {
        type: "example",
        title: "Worked example",
        problem: "A can paint a house in 10 days and B in 15 days. How long together?",
        steps: ["Combined rate = 1/10 + 1/15 = 3/30 + 2/30 = 5/30 = 1/6 per day.", "Time = 6 days."],
        answer: "6 days.",
      },
      { type: "takeaways", items: ["Convert times to rates.", "Add rates, then invert.", "Emptying pipes subtract."] },
    ],
    questions: [
      {
        kind: "generated",
        id: "em-04-together",
        difficulty: 2,
        generate(rng) {
          const [a, b] = rng.pick([[10, 15], [12, 24], [20, 30], [6, 12], [30, 60], [12, 36], [18, 36], [8, 24], [40, 60]] as const);
          const t = (a * b) / (a + b);
          const d = (n: number) => `${num(n)} ${n === 1 ? "day" : "days"}`;
          return {
            key: `${a}-${b}`,
            prompt: `A can complete a project in ${a} days and B in ${b} days. Working together, how long will they take?`,
            correct: d(t),
            distractors: distractors(d(t), [d((a + b) / 2), d(b - a), d(a + b), d(t + 2), d(Math.min(a, b) / 2)]),
            explanation: `Combined rate = 1/${a} + 1/${b} = ${a + b}/${a * b} per day, so time = ${a * b}/${a + b} = ${num(t)} days.`,
          };
        },
      },
      {
        kind: "generated",
        id: "em-04-pipes",
        difficulty: 3,
        generate(rng) {
          const [a, b] = rng.pick([[2, 3], [3, 4], [4, 6], [6, 10], [4, 12], [6, 12], [10, 15], [5, 20], [8, 12]] as const);
          const t = (a * b) / (b - a);
          const h = (n: number) => `${num(n)} ${n === 1 ? "hour" : "hours"}`;
          return {
            key: `${a}-${b}`,
            prompt: `Pipe A fills a tank in ${a} hours; pipe B empties it in ${b} hours. If both are opened on an empty tank, how long until it is full?`,
            correct: h(t),
            distractors: distractors(h(t), [h((a * b) / (a + b)), h(b - a), h(a + b), h(t * 2), h(t + 1)]),
            explanation: `Net rate = 1/${a} − 1/${b} = ${b - a}/${a * b} per hour, so time = ${a * b}/${b - a} = ${num(t)} hours.`,
          };
        },
      },
    ],
  },
  {
    id: "everyday-math-05",
    department: "everyday-math",
    chapter: "Data Handling",
    title: "Mean, Median and Mode",
    summary: "Three ways to describe the 'centre' of data — and when each one misleads.",
    minutes: 10,
    blocks: [
      {
        type: "text",
        heading: "Measures of central tendency",
        body: [
          "The **mean** is the sum divided by the count. The **median** is the middle value of sorted data (the average of the two middle values when the count is even). The **mode** is the most frequent value.",
          "The mean is pulled by outliers; the median is **robust**. Household incomes are usually summarised by the median for this reason.",
        ],
      },
      {
        type: "example",
        title: "Worked example — finding a missing value",
        problem: "The mean of five numbers is 18. Four of them are 12, 15, 20 and 25. Find the fifth.",
        steps: ["Total = 5 × 18 = 90.", "Known sum = 12 + 15 + 20 + 25 = 72.", "Fifth = 90 − 72 = 18."],
        answer: "18.",
      },
      {
        type: "activity",
        activity: {
          kind: "selfcheck",
          prompt: "Salaries (₹ thousand): 30, 32, 35, 38, 400. Which measure best represents a typical salary?",
          options: ["Median", "Mean", "Range", "Sum"],
          answerIndex: 0,
          explanation: "The outlier 400 drags the mean to 107; the median (35) reflects a typical employee.",
        },
      },
      { type: "takeaways", items: ["Mean = sum ÷ count.", "Median resists outliers.", "Use total = mean × count for missing-value problems."] },
    ],
    questions: [
      {
        kind: "generated",
        id: "em-05-missing",
        difficulty: 2,
        generate(rng) {
          const n = rng.pick([5, 6]);
          const mean = rng.int(15, 40);
          const known = Array.from({ length: n - 1 }, () => rng.int(mean - 12, mean + 12));
          const missing = mean * n - known.reduce((s, x) => s + x, 0);
          if (missing <= 0) throw new Error("negative");
          return {
            key: `${n}-${mean}-${known.join(",")}`,
            prompt: `The mean of ${n} numbers is ${mean}. ${n - 1} of them are ${known.join(", ")}. What is the remaining number?`,
            correct: `${missing}`,
            distractors: distractors(`${missing}`, [`${mean}`, `${missing + n}`, `${Math.abs(missing - n)}`, `${mean * (n - 1) - known.reduce((s, x) => s + x, 0) + mean}`, `${missing + 1}`]),
            explanation: `Total = ${n} × ${mean} = ${mean * n}. Known sum = ${known.reduce((s, x) => s + x, 0)}. Missing = ${missing}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "em-05-median",
        difficulty: 3,
        generate(rng) {
          const values = Array.from({ length: 6 }, () => rng.int(10, 60));
          const sorted = [...values].sort((a, b) => a - b);
          const median = (sorted[2] + sorted[3]) / 2;
          const mean = values.reduce((s, x) => s + x, 0) / 6;
          const f = (n: number) => num(n);
          return {
            key: values.join(","),
            prompt: `Find the median of: ${values.join(", ")}.`,
            correct: f(median),
            distractors: distractors(f(median), [f(mean), f(values[2]), f((values[2] + values[3]) / 2), f(sorted[2]), f(sorted[3])]),
            explanation: `Sorted: ${sorted.join(", ")}. With 6 values the median is the mean of the 3rd and 4th: (${sorted[2]} + ${sorted[3]})/2 = ${f(median)}.`,
          };
        },
      },
    ],
  },
  {
    id: "everyday-math-06",
    department: "everyday-math",
    chapter: "Mensuration",
    title: "Surface Area and Volume",
    summary: "Cylinders, cones and spheres — and how their formulas relate.",
    minutes: 11,
    blocks: [
      {
        type: "formula",
        label: "Volumes",
        expr: "cylinder πr²h      cone ⅓πr²h      sphere ⁴⁄₃πr³",
        note: "A cone holds exactly one third of the cylinder with the same base and height.",
      },
      {
        type: "formula",
        label: "Surface areas",
        expr: "cylinder (curved) 2πrh      cone (curved) πrl      sphere 4πr²",
        note: "l is the slant height of the cone: l = √(r² + h²).",
      },
      {
        type: "example",
        title: "Worked example",
        problem: "A cylindrical tank has radius 7 m and height 10 m. How many litres does it hold? (π = 22/7)",
        steps: ["V = 22/7 × 7² × 10 = 22 × 7 × 10 = 1540 m³.", "1 m³ = 1000 litres, so 1,540,000 litres."],
        answer: "15.4 lakh litres.",
      },
      {
        type: "facts",
        items: ["Doubling every linear dimension multiplies area by 4 and volume by 8.", "1 litre = 1000 cm³; 1 m³ = 1000 litres."],
      },
      { type: "takeaways", items: ["Know the three core volume formulas.", "Volume scales with the cube of length.", "Watch your units."] },
    ],
    questions: [
      {
        kind: "generated",
        id: "em-06-cylinder",
        difficulty: 2,
        generate(rng) {
          const r = rng.pick([7, 14, 21]);
          const h = rng.int(3, 20);
          const v = (22 / 7) * r * r * h;
          const c = (n: number) => `${num(n)} cm³`;
          return {
            key: `${r}-${h}`,
            prompt: `Find the volume of a cylinder of radius ${r} cm and height ${h} cm (use π = 22/7).`,
            correct: c(v),
            distractors: distractors(c(v), [c(v / 3), c(2 * (22 / 7) * r * h), c((22 / 7) * r * h * h), c((22 / 7) * 4 * r * r * h), c(v * 2)]),
            explanation: `V = πr²h = 22/7 × ${r}² × ${h} = ${num(v)} cm³.`,
          };
        },
      },
      {
        kind: "generated",
        id: "em-06-scale",
        difficulty: 3,
        generate(rng) {
          const k = rng.pick([2, 3, 4]);
          const shape = rng.pick(["sphere", "cube", "cone"] as const);
          const correct = `${k ** 3} times`;
          return {
            key: `${shape}-${k}`,
            prompt: `Every linear dimension of a ${shape} is multiplied by ${k}. By what factor does its volume change?`,
            correct,
            distractors: distractors(correct, [`${k} times`, `${k ** 2} times`, `${3 * k} times`, `${k ** 4} times`]),
            explanation: `Volume scales with the cube of length: ${k}³ = ${k ** 3}.`,
          };
        },
      },
    ],
  },
];
