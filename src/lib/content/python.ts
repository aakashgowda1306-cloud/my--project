import type { Lesson, Rng } from "../types";
import { distractors } from "./helpers";

/*
 * Python questions are "what does this code print?" items. Each generator computes the
 * expected output in TypeScript using Python's rules, and the test suite runs every
 * generated snippet through a real Python interpreter to confirm the answer.
 */

const floorDiv = (a: number, b: number) => Math.floor(a / b);
const pyMod = (a: number, b: number) => a - b * Math.floor(a / b);
const pyList = (xs: (number | string)[]) => `[${xs.map((x) => (typeof x === "string" ? `'${x}'` : `${x}`)).join(", ")}]`;

/** Python slicing for strings, including negative indices and steps. */
export function pySlice(s: string, start?: number, stop?: number, step = 1): string {
  const n = s.length;
  let out = "";
  if (step > 0) {
    const a = start === undefined ? 0 : start < 0 ? Math.max(n + start, 0) : Math.min(start, n);
    const b = stop === undefined ? n : stop < 0 ? Math.max(n + stop, 0) : Math.min(stop, n);
    for (let i = a; i < b; i += step) out += s[i];
  } else {
    const a = start === undefined ? n - 1 : start < 0 ? Math.max(n + start, -1) : Math.min(start, n - 1);
    const b = stop === undefined ? -1 : stop < 0 ? Math.max(n + stop, -1) : Math.min(stop, n - 1);
    for (let i = a; i > b; i += step) out += s[i];
  }
  return out;
}

const range = (a: number, b: number, step = 1) => {
  const out: number[] = [];
  for (let i = a; step > 0 ? i < b : i > b; i += step) out.push(i);
  return out;
};

const WORDS = ["ALGORITHM", "DATABASE", "FUNCTION", "VARIABLE", "KEYBOARD", "NOTEBOOK", "TEMPLATE", "COMPILER", "SEQUENCE", "BOOLEAN"];

export const pythonLessons: Lesson[] = [
  {
    id: "python-01",
    department: "python",
    chapter: "Foundations",
    title: "Variables, Types and Operators",
    summary: "How Python stores values, and the arithmetic rules that trip up even experienced programmers.",
    minutes: 12,
    blocks: [
      {
        type: "text",
        heading: "Names point to values",
        body: [
          "A Python **variable** is a name bound to a value: `score = 90`. Python is **dynamically typed** — the value carries its type, not the name — so the same name can later hold a string.",
          "The core built-in types are **int** (whole numbers of any size), **float** (decimals), **str** (text), and **bool** (`True` or `False`). `type(x)` tells you which one a value is.",
        ],
      },
      {
        type: "code",
        title: "The arithmetic operators",
        code: "a = 17\nb = 5\nprint(a / b)     # true division always gives a float\nprint(a // b)    # floor division\nprint(a % b)     # remainder\nprint(a ** 2)    # power\nprint(-17 // 5)  # floors towards minus infinity\nprint(-17 % 5)   # remainder takes the sign of the divisor",
        output: "3.4\n3\n2\n289\n-4\n3",
      },
      {
        type: "text",
        heading: "Two rules worth memorising",
        body: [
          "**Floor division rounds down, not towards zero.** −17 / 5 = −3.4, and the floor of −3.4 is −4. The remainder then satisfies `a == (a // b) * b + a % b`, which forces −17 % 5 to be 3.",
          "**Exponentiation binds tighter than a leading minus.** `-3 ** 2` means `-(3 ** 2)`, which is −9. Write `(-3) ** 2` to square a negative number.",
        ],
      },
      {
        type: "activity",
        activity: {
          kind: "python",
          title: "Try it — run real Python",
          description: "Edit the code and press Run. Predict each line before you run it.",
          starter: "a = -23\nb = 6\nprint(a // b, a % b)\nprint((a // b) * b + a % b == a)\nprint(-2 ** 4, (-2) ** 4)\nprint(type(10 / 2), type(10 // 2))",
        },
      },
      {
        type: "takeaways",
        items: [
          "`/` always returns a float; `//` floors; `%` follows the divisor's sign.",
          "`**` is evaluated before unary minus and is right-associative: `2 ** 3 ** 2 == 2 ** 9`.",
          "Use `type()` to inspect values while you learn.",
        ],
      },
    ],
    questions: [
      {
        kind: "generated",
        id: "py-01-floordiv",
        difficulty: 2,
        generate(rng: Rng) {
          const a = rng.pick([-1, 1]) * rng.int(11, 47);
          const b = rng.pick([3, 4, 6, 7, 8, 9]) * (rng.next() < 0.25 ? -1 : 1);
          if (a % b === 0) throw new Error("exact");
          const q = floorDiv(a, b);
          const r = pyMod(a, b);
          const tq = Math.trunc(a / b);
          const tr = a - b * tq;
          const code = `a = ${a}\nb = ${b}\nprint(a // b, a % b)`;
          const correct = `${q} ${r}`;
          return {
            key: `${a}/${b}`,
            prompt: "What does this code print?",
            code,
            correct,
            distractors: distractors(correct, [`${tq} ${tr}`, `${q} ${-r}`, `${q + 1} ${r}`, `${tq} ${r}`, `${r} ${q}`]),
            explanation: `a / b = ${(a / b).toFixed(3)}. Floor division rounds down to ${q}, and a % b = a − (a // b) × b = ${a} − (${q * b}) = ${r}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "py-01-precedence",
        difficulty: 3,
        generate(rng: Rng) {
          const a = rng.int(1, 9);
          const b = rng.int(2, 5);
          const c = rng.int(2, 4);
          const d = rng.int(1, 9);
          const correct = a + b * c ** 2 - d;
          const code = `print(${a} + ${b} * ${c} ** 2 - ${d})`;
          return {
            key: `${a}-${b}-${c}-${d}`,
            prompt: "What does this code print?",
            code,
            correct: `${correct}`,
            distractors: distractors(`${correct}`, [
              `${((a + b) * c) ** 2 - d}`,
              `${(a + b * c) ** 2 - d}`,
              `${a + (b * c) ** 2 - d}`,
              `${(a + b) * c ** 2 - d}`,
              `${a + b * c * 2 - d}`,
            ]),
            explanation: `Exponentiation first: ${c} ** 2 = ${c * c}. Then multiplication: ${b} * ${c * c} = ${b * c * c}. Then left to right: ${a} + ${b * c * c} − ${d} = ${correct}.`,
          };
        },
      },
      {
        kind: "static",
        id: "py-01-q-neg-power",
        difficulty: 1,
        prompt: "What does this code print?",
        code: "print(-3 ** 2)",
        options: ["-9", "9", "-6", "6"],
        answerIndex: 0,
        explanation: "`**` binds more tightly than the unary minus, so this is -(3 ** 2) = -9.",
      },
      {
        kind: "static",
        id: "py-01-q-type",
        difficulty: 2,
        prompt: "What does this code print?",
        code: "print(type(8 / 4), 8 // 4)",
        options: ["<class 'float'> 2", "<class 'int'> 2", "<class 'float'> 2.0", "<class 'int'> 2.0"],
        answerIndex: 0,
        explanation: "True division always returns a float (2.0), so its type is float; floor division of two ints returns the int 2.",
      },
    ],
  },
  {
    id: "python-02",
    department: "python",
    chapter: "Foundations",
    title: "Strings and Slicing",
    summary: "Indexing, slicing with steps, and the string methods you'll use every day.",
    minutes: 12,
    blocks: [
      {
        type: "text",
        heading: "Strings are sequences",
        body: [
          "A string is an **immutable sequence** of characters. Index 0 is the first character and index −1 is the last.",
          "A **slice** `s[start:stop:step]` takes characters from `start` up to but **not including** `stop`. Any part can be left out: `s[:3]` is the first three characters, `s[-3:]` the last three, `s[::2]` every second character and `s[::-1]` the string reversed.",
          "Because strings are immutable, `s[0] = 'X'` raises a `TypeError`. Methods such as `upper()`, `replace()` and `strip()` return a **new** string instead.",
        ],
      },
      {
        type: "code",
        title: "Slicing in action",
        code: 's = "PYTHONIC"\nprint(s[0], s[-1])\nprint(s[2:5])\nprint(s[:3], s[-3:])\nprint(s[::2])\nprint(s[::-1])\nprint(len(s), s.count("O"), s.lower())',
        output: "P C\nTHO\nPYT NIC\nPTOI\nCINOHTYP\n8 1 pythonic",
      },
      {
        type: "code",
        title: "Building strings",
        code: 'name = "Asha"\nscore = 4\nprint(f"{name} scored {score}/6")\nprint("-".join(["a", "b", "c"]))\nprint("one two  three".split())',
        output: "Asha scored 4/6\na-b-c\n['one', 'two', 'three']",
      },
      {
        type: "activity",
        activity: {
          kind: "python",
          title: "Slice it yourself",
          description: "Change the slices and predict the output before running.",
          starter: 'word = "ALGORITHM"\nprint(word[1:4])\nprint(word[-4:])\nprint(word[::3])\nprint(word[::-1])\nprint(word.replace("A", "@").lower())',
        },
      },
      {
        type: "takeaways",
        items: [
          "The stop index of a slice is excluded.",
          "Negative indices count from the end; a step of −1 reverses.",
          "Strings never change in place — methods return new strings.",
        ],
      },
    ],
    questions: [
      {
        kind: "generated",
        id: "py-02-slice",
        difficulty: 2,
        generate(rng: Rng) {
          const s = rng.pick(WORDS);
          const n = s.length;
          const form = rng.int(0, 4);
          let expr: string;
          let correct: string;
          let wrong: string[];
          if (form === 0) {
            const a = rng.int(1, n - 4);
            const b = rng.int(a + 2, n - 1);
            expr = `s[${a}:${b}]`;
            correct = pySlice(s, a, b);
            wrong = [pySlice(s, a, b + 1), pySlice(s, a + 1, b + 1), pySlice(s, a - 1, b), pySlice(s, a + 1, b)];
          } else if (form === 1) {
            const k = rng.int(2, 4);
            expr = `s[-${k}:]`;
            correct = pySlice(s, -k);
            wrong = [pySlice(s, -k - 1), pySlice(s, -k + 1), pySlice(s, 0, k), pySlice(s, undefined, -k)];
          } else if (form === 2) {
            expr = "s[::2]";
            correct = pySlice(s, undefined, undefined, 2);
            wrong = [pySlice(s, 1, undefined, 2), pySlice(s, 0, 2), pySlice(s, undefined, undefined, 3), pySlice(s, undefined, undefined, -2)];
          } else if (form === 3) {
            const a = rng.int(0, 2);
            expr = `s[${a}::3]`;
            correct = pySlice(s, a, undefined, 3);
            wrong = [pySlice(s, a, 3), pySlice(s, a + 1, undefined, 3), pySlice(s, a, undefined, 2), pySlice(s, undefined, undefined, -3)];
          } else {
            const k = rng.int(3, 5);
            expr = `s[${k}::-1]`;
            correct = pySlice(s, k, undefined, -1);
            wrong = [pySlice(s, k - 1, undefined, -1), pySlice(s, 0, k + 1), pySlice(s, undefined, undefined, -1), pySlice(s, k + 1, undefined, -1)];
          }
          const code = `s = "${s}"\nprint(${expr})`;
          return {
            key: `${s}-${expr}`,
            prompt: "What does this code print?",
            code,
            correct,
            distractors: distractors(correct, wrong.filter((w) => w.length > 0)),
            explanation: `Index the characters of "${s}" from 0 to ${n - 1}. ${expr} gives "${correct}" — remember the stop index is excluded and a negative step walks backwards.`,
          };
        },
      },
      {
        kind: "generated",
        id: "py-02-methods",
        difficulty: 3,
        generate(rng: Rng) {
          const s = rng.pick(WORDS);
          const ch = rng.pick([...new Set(s.split(""))]);
          const count = s.split("").filter((c) => c === ch).length;
          const idx = s.indexOf(ch);
          const code = `s = "${s}"\nprint(len(s), s.count("${ch}"), s.find("${ch}"))`;
          const correct = `${s.length} ${count} ${idx}`;
          return {
            key: `${s}-${ch}`,
            prompt: "What does this code print?",
            code,
            correct,
            distractors: distractors(correct, [
              `${s.length} ${count} ${idx + 1}`,
              `${s.length - 1} ${count} ${idx}`,
              `${s.length} ${count + 1} ${idx}`,
              `${s.length} ${count} ${s.lastIndexOf(ch)}`,
              `${s.length - 1} ${count} ${idx + 1}`,
            ]),
            explanation: `len("${s}") is ${s.length}; "${ch}" appears ${count} time${count === 1 ? "" : "s"}; find() returns the first index, counting from 0: ${idx}.`,
          };
        },
      },
      {
        kind: "static",
        id: "py-02-q-join",
        difficulty: 1,
        prompt: "What does this code print?",
        code: 'print("-".join(["a", "b", "c"]))',
        options: ["a-b-c", "-a-b-c-", "abc", "['a', 'b', 'c']"],
        answerIndex: 0,
        explanation: "join() puts the separator between items, not before or after them.",
      },
      {
        kind: "static",
        id: "py-02-q-chain",
        difficulty: 2,
        prompt: "What does this code print?",
        code: 's = "hello world"\nprint(s.upper()[1:4], s.title())',
        options: ["ELL Hello World", "HEL Hello World", "ELLO Hello world", "ell Hello World"],
        answerIndex: 0,
        explanation: "upper() gives 'HELLO WORLD'; [1:4] takes indices 1, 2, 3 → 'ELL'. title() capitalises each word.",
      },
    ],
  },
  {
    id: "python-03",
    department: "python",
    chapter: "Data Structures",
    title: "Lists, Loops and Comprehensions",
    summary: "Storing many values, walking through them, and building new lists in one line.",
    minutes: 13,
    blocks: [
      {
        type: "text",
        heading: "Lists",
        body: [
          "A **list** is an ordered, **mutable** collection: `nums = [4, 8, 15]`. You can change it in place with `append()`, `insert()`, `pop()` and `sort()`.",
          "Assignment does not copy a list. After `b = a`, both names refer to the **same** list, so `b.append(1)` changes `a` too. Use `a.copy()` or `a[:]` for an independent copy.",
        ],
      },
      {
        type: "text",
        heading: "Loops",
        body: [
          "`range(start, stop, step)` produces numbers from start up to but not including stop. `for i in range(1, 6)` runs with i = 1, 2, 3, 4, 5.",
          "A `while` loop repeats while its condition is true — make sure something in the body moves it towards false.",
          "A **list comprehension** builds a list from a loop and an optional filter: `[x * x for x in range(10) if x % 2 == 0]`.",
        ],
      },
      {
        type: "code",
        title: "Three ways to collect even squares",
        code: "evens = []\nfor x in range(10):\n    if x % 2 == 0:\n        evens.append(x * x)\nprint(evens)\n\nprint([x * x for x in range(10) if x % 2 == 0])\nprint(sum(x * x for x in range(0, 10, 2)))",
        output: "[0, 4, 16, 36, 64]\n[0, 4, 16, 36, 64]\n120",
      },
      {
        type: "activity",
        activity: {
          kind: "python",
          title: "Loop lab",
          description: "Try changing the range, the filter, and the aliasing example.",
          starter: "a = [3, 1, 2]\nb = a\nb.append(9)\nprint(a)\n\nc = a.copy()\nc.append(100)\nprint(a, c)\n\nprint([n for n in range(1, 31) if n % 3 == 0 and n % 5 != 0])\n\nn, steps = 100, 0\nwhile n > 1:\n    n //= 2\n    steps += 1\nprint(steps)",
        },
      },
      {
        type: "takeaways",
        items: [
          "range() excludes its stop value.",
          "b = a shares one list; copy() makes a new one.",
          "Comprehensions are concise loops that build lists.",
        ],
      },
    ],
    questions: [
      {
        kind: "generated",
        id: "py-03-range-sum",
        difficulty: 2,
        generate(rng: Rng) {
          const a = rng.int(1, 5);
          const step = rng.pick([1, 2, 3]);
          const b = a + step * rng.int(3, 6) + rng.int(0, step - 1);
          const xs = range(a, b, step);
          const correct = xs.reduce((s, x) => s + x, 0);
          const inclusive = range(a, b + 1, step).reduce((s, x) => s + x, 0);
          const code = `total = 0\nfor i in range(${a}, ${b}${step === 1 ? "" : `, ${step}`}):\n    total += i\nprint(total)`;
          return {
            key: `${a}-${b}-${step}`,
            prompt: "What does this code print?",
            code,
            correct: `${correct}`,
            distractors: distractors(`${correct}`, [`${correct + b}`, `${inclusive}`, `${correct - a}`, `${xs.length}`, `${correct + step}`, `${correct - xs[xs.length - 1]}`]),
            explanation: `range(${a}, ${b}${step === 1 ? "" : `, ${step}`}) gives ${xs.join(", ")} (${b} is excluded). Their sum is ${correct}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "py-03-comprehension",
        difficulty: 3,
        generate(rng: Rng) {
          const n = rng.int(8, 14);
          const m = rng.pick([2, 3, 4]);
          const k = rng.pick([2, 3, 5, 10]);
          const pick = (xs: number[]) => xs.map((x) => x * k);
          const correct = pyList(pick(range(0, n).filter((x) => x % m === 0)));
          const code = `print([x * ${k} for x in range(${n}) if x % ${m} == 0])`;
          return {
            key: `${n}-${m}-${k}`,
            prompt: "What does this code print?",
            code,
            correct,
            distractors: distractors(correct, [
              pyList(pick(range(0, n + 1).filter((x) => x % m === 0))),
              pyList(pick(range(1, n).filter((x) => x % m === 0))),
              pyList(pick(range(0, n).filter((x) => x % m !== 0))),
              pyList(range(0, n).filter((x) => x % m === 0)),
              pyList(pick(range(0, n).filter((x) => (x * k) % m === 0)).slice(0, -1)),
            ]),
            explanation: `x runs over 0…${n - 1}; the filter keeps multiples of ${m} (${range(0, n).filter((x) => x % m === 0).join(", ")}), and each is multiplied by ${k}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "py-03-while",
        difficulty: 2,
        generate(rng: Rng) {
          const start = rng.int(20, 300);
          const d = rng.pick([2, 3]);
          let n = start;
          let steps = 0;
          while (n > 1) {
            n = floorDiv(n, d);
            steps++;
          }
          const code = `n = ${start}\nsteps = 0\nwhile n > 1:\n    n = n // ${d}\n    steps += 1\nprint(steps)`;
          return {
            key: `${start}-${d}`,
            prompt: "What does this code print?",
            code,
            correct: `${steps}`,
            distractors: distractors(`${steps}`, [`${steps + 1}`, `${steps - 1}`, `${floorDiv(start, d)}`, `${steps + 2}`]),
            explanation: `Each pass divides n by ${d} (rounding down) until it reaches 1 or below. Starting from ${start}, that takes ${steps} passes.`,
          };
        },
      },
      {
        kind: "static",
        id: "py-03-q-alias",
        difficulty: 1,
        prompt: "What does this code print?",
        code: "a = [1, 2, 3]\nb = a\nb.append(4)\nprint(len(a))",
        options: ["4", "3", "[1, 2, 3, 4]", "7"],
        answerIndex: 0,
        explanation: "b = a makes both names refer to one list, so appending through b also changes a.",
      },
    ],
  },
  {
    id: "python-04",
    department: "python",
    chapter: "Program Structure",
    title: "Functions and Conditionals",
    summary: "Packaging logic into reusable functions and choosing between paths with if/elif/else.",
    minutes: 12,
    blocks: [
      {
        type: "text",
        heading: "Functions",
        body: [
          "`def` defines a function. Parameters can have **default values**: `def power(base, exp=2)`. A function without a `return` statement returns `None`.",
          "Variables assigned inside a function are **local**: they do not change a variable with the same name outside it.",
        ],
      },
      {
        type: "text",
        heading: "Decisions",
        body: [
          "`if`/`elif`/`else` checks conditions top to bottom and runs only the **first** branch that is true.",
          "**Truthiness:** `0`, `0.0`, `\"\"`, `[]`, `{}` and `None` count as false; almost everything else counts as true — including the string `\"0\"`.",
        ],
      },
      {
        type: "code",
        title: "A grading function",
        code: 'def grade(score):\n    if score >= 90:\n        return "A"\n    elif score >= 75:\n        return "B"\n    elif score >= 50:\n        return "C"\n    return "F"\n\nprint(grade(92), grade(75), grade(49))',
        output: "A B F",
      },
      {
        type: "activity",
        activity: {
          kind: "python",
          title: "Write your own function",
          description: "Complete is_leap so that it follows the Gregorian rules, then run it.",
          starter: "def is_leap(year):\n    # divisible by 4, except centuries, unless divisible by 400\n    return year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)\n\nfor y in [1900, 2000, 2024, 2026]:\n    print(y, is_leap(y))",
        },
      },
      {
        type: "takeaways",
        items: [
          "Only the first true branch of an if/elif chain runs.",
          "Defaults fill in missing arguments; no return means None.",
          "Assigning inside a function creates a local variable.",
        ],
      },
    ],
    questions: [
      {
        kind: "generated",
        id: "py-04-branch",
        difficulty: 2,
        generate(rng: Rng) {
          const A = rng.pick([85, 90]);
          const B = rng.pick([70, 75]);
          const C = rng.pick([40, 50]);
          const g = (x: number) => (x >= A ? "A" : x >= B ? "B" : x >= C ? "C" : "F");
          const x = rng.pick([A, B, C, A - 1, B - 1, C - 1, rng.int(0, 100)]);
          const y = rng.pick([A + 3, B + 1, C + 2, rng.int(0, 100)]);
          const correct = `${g(x)} ${g(y)}`;
          const gStrict = (v: number) => (v > A ? "A" : v > B ? "B" : v > C ? "C" : "F");
          const code = `def grade(score):\n    if score >= ${A}:\n        return "A"\n    elif score >= ${B}:\n        return "B"\n    elif score >= ${C}:\n        return "C"\n    return "F"\n\nprint(grade(${x}), grade(${y}))`;
          const letters = ["A", "B", "C", "F"];
          return {
            key: `${A}-${B}-${C}-${x}-${y}`,
            prompt: "What does this code print?",
            code,
            correct,
            distractors: distractors(correct, [
              `${gStrict(x)} ${gStrict(y)}`,
              `${g(y)} ${g(x)}`,
              ...letters.flatMap((l) => [`${l} ${g(y)}`, `${g(x)} ${l}`]),
            ]),
            explanation: `grade(${x}) returns "${g(x)}" and grade(${y}) returns "${g(y)}": each call returns at the first condition that is true, and >= includes the boundary.`,
          };
        },
      },
      {
        kind: "generated",
        id: "py-04-default",
        difficulty: 3,
        generate(rng: Rng) {
          const a = rng.int(2, 6);
          const b = rng.int(2, 4);
          const c = rng.int(3, 4);
          const correct = a ** 2 + b ** c;
          const code = `def power(base, exp=2):\n    return base ** exp\n\nprint(power(${a}) + power(${b}, ${c}))`;
          return {
            key: `${a}-${b}-${c}`,
            prompt: "What does this code print?",
            code,
            correct: `${correct}`,
            distractors: distractors(`${correct}`, [`${a ** c + b ** 2}`, `${a * 2 + b ** c}`, `${a ** 2 + b * c}`, `${a + b ** c}`, `${(a + b) ** c}`]),
            explanation: `power(${a}) uses the default exp=2: ${a ** 2}. power(${b}, ${c}) is ${b ** c}. Sum: ${correct}.`,
          };
        },
      },
      {
        kind: "static",
        id: "py-04-q-scope",
        difficulty: 1,
        prompt: "What does this code print?",
        code: "x = 10\n\ndef change():\n    x = 5\n\nchange()\nprint(x)",
        options: ["10", "5", "None", "15"],
        answerIndex: 0,
        explanation: "Assigning x inside change() creates a new local variable; the global x is untouched.",
      },
      {
        kind: "static",
        id: "py-04-q-truthy",
        difficulty: 2,
        prompt: "What does this code print?",
        code: 'print(bool(0), bool("0"), bool([]))',
        options: ["False True False", "False False False", "True True False", "False True True"],
        answerIndex: 0,
        explanation: "0 and the empty list are falsy. \"0\" is a non-empty string, so it is truthy.",
      },
    ],
  },
  {
    id: "python-05",
    department: "python",
    chapter: "Data Structures",
    title: "Dictionaries and Sets",
    summary: "Fast lookup by key, counting, and working with unique values.",
    minutes: 11,
    blocks: [
      {
        type: "text",
        heading: "Dictionaries",
        body: [
          "A **dict** maps unique keys to values: `ages = {\"asha\": 17, \"ravi\": 18}`. Looking up a missing key with `d[key]` raises `KeyError`; `d.get(key, default)` returns the default instead.",
          "Dictionaries remember insertion order (Python 3.7+). Looping over a dict gives its keys; `.items()` gives (key, value) pairs.",
        ],
      },
      {
        type: "text",
        heading: "Sets",
        body: [
          "A **set** holds unique values with no order: `{1, 2, 2, 3}` is `{1, 2, 3}`. Checking `x in s` is fast on average, unlike a list.",
          "Set algebra: `a | b` (union), `a & b` (intersection), `a - b` (difference).",
        ],
      },
      {
        type: "code",
        title: "Counting words",
        code: 'words = "the cat and the hat and the bat".split()\ncounts = {}\nfor w in words:\n    counts[w] = counts.get(w, 0) + 1\nprint(counts)\nprint(len(set(words)), max(counts, key=counts.get))',
        output: "{'the': 3, 'cat': 1, 'and': 2, 'hat': 1, 'bat': 1}\n5 the",
      },
      {
        type: "activity",
        activity: {
          kind: "python",
          title: "Set and dictionary lab",
          description: "Find which students are in both clubs, and count letters in a word.",
          starter: 'chess = {"asha", "ravi", "meera", "john"}\ncoding = {"ravi", "john", "sara"}\nprint(sorted(chess & coding))\nprint(sorted(chess | coding))\nprint(sorted(chess - coding))\n\nletters = {}\nfor ch in "mississippi":\n    letters[ch] = letters.get(ch, 0) + 1\nprint(letters)',
        },
      },
      {
        type: "takeaways",
        items: ["Use get() to avoid KeyError.", "Sets remove duplicates automatically.", "| & - give union, intersection and difference."],
      },
    ],
    questions: [
      {
        kind: "generated",
        id: "py-05-count",
        difficulty: 2,
        generate(rng: Rng) {
          const pool = ["red", "blue", "green", "gold"];
          const words = Array.from({ length: rng.int(6, 9) }, () => rng.pick(pool));
          const target = rng.pick(words);
          const cnt = words.filter((w) => w === target).length;
          const uniq = new Set(words).size;
          const code = `words = ${pyList(words)}\ncounts = {}\nfor w in words:\n    counts[w] = counts.get(w, 0) + 1\nprint(counts["${target}"], len(counts))`;
          const correct = `${cnt} ${uniq}`;
          return {
            key: words.join(",") + `>${target}`,
            prompt: "What does this code print?",
            code,
            correct,
            distractors: distractors(correct, [`${cnt} ${words.length}`, `${cnt + 1} ${uniq}`, `${cnt - 1} ${uniq}`, `${uniq} ${cnt}`, `${cnt} ${uniq + 1}`]),
            explanation: `"${target}" appears ${cnt} times. len(counts) is the number of distinct words: ${uniq}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "py-05-sets",
        difficulty: 3,
        generate(rng: Rng) {
          const make = () => [...new Set(Array.from({ length: rng.int(4, 6) }, () => rng.int(1, 9)))].sort((x, y) => x - y);
          const a = make();
          const b = make();
          const union = new Set([...a, ...b]).size;
          const inter = a.filter((x) => b.includes(x)).length;
          const diff = a.filter((x) => !b.includes(x)).length;
          const code = `a = {${a.join(", ")}}\nb = {${b.join(", ")}}\nprint(len(a | b), len(a & b), len(a - b))`;
          const correct = `${union} ${inter} ${diff}`;
          return {
            key: `${a.join(",")}|${b.join(",")}`,
            prompt: "What does this code print?",
            code,
            correct,
            distractors: distractors(correct, [
              `${a.length + b.length} ${inter} ${diff}`,
              `${union} ${inter} ${b.filter((x) => !a.includes(x)).length === diff ? diff + 1 : b.filter((x) => !a.includes(x)).length}`,
              `${inter} ${union} ${diff}`,
              `${union} ${diff} ${inter}`,
              `${union + 1} ${inter} ${diff}`,
            ]),
            explanation: `Union has ${union} distinct values, the intersection ${inter} (shared values), and a − b keeps the ${diff} values of a that are not in b.`,
          };
        },
      },
      {
        kind: "static",
        id: "py-05-q-get",
        difficulty: 1,
        prompt: "What does this code print?",
        code: 'd = {"a": 1, "b": 2}\nprint(d.get("c", 0) + d["b"])',
        options: ["2", "3", "KeyError", "None"],
        answerIndex: 0,
        explanation: "get() returns the default 0 for the missing key 'c'; d['b'] is 2, so the sum is 2.",
      },
      {
        kind: "static",
        id: "py-05-q-setlen",
        difficulty: 2,
        prompt: "What does this code print?",
        code: "nums = [3, 1, 3, 2, 1, 3]\nprint(len(set(nums)), sorted(set(nums)))",
        options: ["3 [1, 2, 3]", "6 [1, 1, 2, 3, 3, 3]", "3 [3, 1, 2]", "4 [1, 2, 3]"],
        answerIndex: 0,
        explanation: "set() keeps one copy of each value: {1, 2, 3}. sorted() returns them as an ordered list.",
      },
    ],
  },
  {
    id: "python-06",
    department: "python",
    chapter: "Algorithms",
    title: "Recursion and Algorithmic Thinking",
    summary: "Functions that call themselves, and how to reason about how fast code runs.",
    minutes: 13,
    blocks: [
      {
        type: "text",
        heading: "Recursion",
        body: [
          "A **recursive** function solves a problem by calling itself on a smaller version of it. Every recursive function needs a **base case** that stops the calls; without one, Python raises `RecursionError` (default limit about 1000 calls).",
          "Trace recursion from the bottom up: work out the base case, then the call just above it, and so on.",
        ],
      },
      {
        type: "code",
        title: "Factorial and digit sum",
        code: "def factorial(n):\n    if n <= 1:          # base case\n        return 1\n    return n * factorial(n - 1)\n\ndef digit_sum(n):\n    if n < 10:\n        return n\n    return n % 10 + digit_sum(n // 10)\n\nprint(factorial(5), digit_sum(2026))",
        output: "120 10",
      },
      {
        type: "text",
        heading: "How fast is it? Big-O",
        body: [
          "**Big-O notation** describes how running time grows with input size n. Linear search checks items one by one: **O(n)**. **Binary search** halves a sorted list each step: **O(log n)** — about 20 comparisons for a million items, since 2²⁰ ≈ 1,048,576.",
          "Python's built-in `sorted()` runs in **O(n log n)**. Two nested loops over the same list are typically **O(n²)**.",
        ],
      },
      {
        type: "activity",
        activity: {
          kind: "python",
          title: "Binary search, step by step",
          description: "Run it, then change the target and the list size to see how few steps it needs.",
          starter: "def binary_search(items, target):\n    lo, hi, steps = 0, len(items) - 1, 0\n    while lo <= hi:\n        steps += 1\n        mid = (lo + hi) // 2\n        if items[mid] == target:\n            return mid, steps\n        if items[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid - 1\n    return -1, steps\n\nnums = list(range(0, 2_000_000, 2))\nprint(binary_search(nums, 1_337_000))",
        },
      },
      {
        type: "takeaways",
        items: ["Every recursion needs a base case.", "Binary search is O(log n) but needs sorted data.", "Nested loops over n items usually mean O(n²)."],
      },
    ],
    questions: [
      {
        kind: "generated",
        id: "py-06-recursion",
        difficulty: 3,
        generate(rng: Rng) {
          const base = rng.int(1, 3);
          const m = rng.int(2, 3);
          const add = rng.int(1, 4);
          const N = rng.int(3, 5);
          const f = (n: number): number => (n <= 1 ? base : f(n - 1) * m + add);
          const g = (n: number): number => (n <= 1 ? base : g(n - 1) * m);
          const code = `def f(n):\n    if n <= 1:\n        return ${base}\n    return f(n - 1) * ${m} + ${add}\n\nprint(f(${N}))`;
          const correct = `${f(N)}`;
          return {
            key: `${base}-${m}-${add}-${N}`,
            prompt: "What does this code print?",
            code,
            correct,
            distractors: distractors(correct, [`${f(N - 1)}`, `${f(N + 1)}`, `${g(N)}`, `${f(N) + add}`, `${f(N) - 1}`]),
            explanation: `Work up from the base case: f(1) = ${base}${range(2, N + 1).map((k) => `, f(${k}) = ${f(k)}`).join("")}.`,
          };
        },
      },
      {
        kind: "generated",
        id: "py-06-digits",
        difficulty: 2,
        generate(rng: Rng) {
          const N = rng.int(1000, 99999);
          const digits = `${N}`.split("").map(Number);
          const sum = digits.reduce((s, d) => s + d, 0);
          const code = `def digit_sum(n):\n    if n < 10:\n        return n\n    return n % 10 + digit_sum(n // 10)\n\nprint(digit_sum(${N}))`;
          return {
            key: `${N}`,
            prompt: "What does this code print?",
            code,
            correct: `${sum}`,
            distractors: distractors(`${sum}`, [`${digits.length}`, `${sum - digits[0]}`, `${sum + 1}`, `${N % 10}`, `${sum - digits[digits.length - 1]}`]),
            explanation: `The function peels off the last digit with % 10 and recurses on n // 10: ${digits.join(" + ")} = ${sum}.`,
          };
        },
      },
      {
        kind: "static",
        id: "py-06-q-binary",
        difficulty: 2,
        prompt: "Binary search on a sorted list of 1,000,000 items needs at most about how many comparisons?",
        options: ["20", "1,000", "500,000", "1,000,000"],
        answerIndex: 0,
        explanation: "Each comparison halves the remaining range, so about log₂(1,000,000) ≈ 20 steps suffice.",
        verify: () => Math.ceil(Math.log2(1_000_000)) === 20,
      },
      {
        kind: "static",
        id: "py-06-q-bigo",
        difficulty: 1,
        prompt: "What is the worst-case time complexity of searching an unsorted list item by item?",
        options: ["O(n)", "O(log n)", "O(1)", "O(n²)"],
        answerIndex: 0,
        explanation: "In the worst case every one of the n items must be checked.",
      },
    ],
  },
];
