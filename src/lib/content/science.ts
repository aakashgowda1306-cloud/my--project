import type { Lesson } from "../types";

export const scienceLessons: Lesson[] = [
  {
    id: "science-01",
    department: "science",
    chapter: "Modern Physics",
    title: "Special Relativity and Time Dilation",
    summary:
      "Why the speed of light is the same for every observer, and how that single fact forces moving clocks to run slow.",
    minutes: 12,
    blocks: [
      {
        type: "text",
        heading: "Two postulates",
        body: [
          "In 1905 Albert Einstein built special relativity on two postulates. First, the laws of physics are identical in every **inertial** (non-accelerating) frame of reference. Second, the speed of light in a vacuum, **c ≈ 2.998 × 10⁸ m/s**, is the same for all inertial observers, regardless of the motion of the source.",
          "The second postulate is deeply counter-intuitive. If you chase a light beam at half the speed of light, you still measure it receding from you at c. For speeds to stay fixed, measurements of **time** and **length** must change instead.",
        ],
      },
      {
        type: "formula",
        label: "Lorentz factor",
        expr: "γ = 1 / √(1 − v²/c²)",
        note: "γ ≥ 1 always. It is ≈ 1 at everyday speeds and grows without bound as v → c.",
      },
      {
        type: "formula",
        label: "Time dilation and length contraction",
        expr: "Δt = γ·Δt₀      L = L₀ / γ",
        note: "Δt₀ is the proper time measured by a clock at rest relative to the event; L₀ is the proper length measured at rest.",
      },
      {
        type: "example",
        title: "Worked example — the muon puzzle",
        problem:
          "Muons created in the upper atmosphere have a proper mean lifetime of 2.2 μs. If a muon travels at v = 0.98c, what lifetime does an observer on the ground measure?",
        steps: [
          "v²/c² = 0.98² = 0.9604, so 1 − v²/c² = 0.0396.",
          "√0.0396 ≈ 0.199, so γ ≈ 1 / 0.199 ≈ 5.03.",
          "Δt = γ·Δt₀ ≈ 5.03 × 2.2 μs ≈ 11.1 μs.",
        ],
        answer:
          "About 11 μs — five times longer, which is why far more muons reach sea level than Newtonian physics predicts.",
      },
      {
        type: "activity",
        activity: {
          kind: "calculator",
          id: "lorentz",
          title: "Explore the Lorentz factor",
          description: "Slide the speed towards c and watch γ, time dilation and length contraction respond.",
        },
      },
      {
        type: "facts",
        title: "Important facts",
        items: [
          "GPS satellites must correct for relativity: special relativity slows their clocks by about 7 μs/day, while general relativity (weaker gravity) speeds them up by about 45 μs/day.",
          "Length contraction happens only along the direction of motion.",
          "Mass–energy equivalence, E = mc², is a consequence of the same theory.",
        ],
      },
      {
        type: "takeaways",
        items: [
          "The invariance of c forces time and space to be relative.",
          "Moving clocks run slow by the factor γ; moving rods shrink by 1/γ.",
          "Relativistic effects are tiny at everyday speeds but measurable in particle physics and satellite navigation.",
        ],
      },
    ],
    questions: [
      {
        kind: "static",
        id: "sci-01-q1",
        difficulty: 1,
        prompt: "Which quantity is the same for all inertial observers in special relativity?",
        options: [
          "The speed of light in a vacuum",
          "The time interval between two events",
          "The length of a moving rod",
          "The kinetic energy of a particle",
        ],
        answerIndex: 0,
        explanation:
          "Einstein's second postulate: c is invariant. Time intervals and lengths depend on the observer's frame.",
      },
      {
        kind: "static",
        id: "sci-01-q2",
        difficulty: 2,
        prompt: "A spacecraft moves at v = 0.6c. What is its Lorentz factor γ?",
        options: ["1.25", "1.67", "0.80", "1.60"],
        answerIndex: 0,
        explanation: "γ = 1/√(1 − 0.36) = 1/√0.64 = 1/0.8 = 1.25.",
        verify: () => Math.abs(1 / Math.sqrt(1 - 0.36) - 1.25) < 1e-9,
      },
      {
        kind: "static",
        id: "sci-01-q3",
        difficulty: 3,
        prompt:
          "A rod has proper length 10 m. How long does it appear to an observer it passes at 0.8c (along its length)?",
        options: ["6 m", "16.7 m", "8 m", "3.6 m"],
        answerIndex: 0,
        explanation: "γ = 1/√(1 − 0.64) = 1/0.6 = 5/3. L = L₀/γ = 10 × 0.6 = 6 m.",
        verify: () => Math.abs(10 * Math.sqrt(1 - 0.64) - 6) < 1e-9,
      },
      {
        kind: "static",
        id: "sci-01-q4",
        difficulty: 3,
        prompt:
          "Due to special relativity alone, how do the clocks on GPS satellites behave relative to clocks on the ground?",
        options: [
          "They run slow by about 7 μs per day",
          "They run fast by about 7 μs per day",
          "They run fast by about 45 μs per day",
          "They are unaffected because the satellites are in free fall",
        ],
        answerIndex: 0,
        explanation:
          "Orbital speed slows satellite clocks by ≈ 7 μs/day (special relativity). The +45 μs/day comes from general relativity; the net drift is ≈ +38 μs/day.",
      },
    ],
  },
  {
    id: "science-02",
    department: "science",
    chapter: "Thermal Physics",
    title: "Entropy and the Carnot Limit",
    summary:
      "The second law of thermodynamics sets a hard ceiling on how efficiently any engine can turn heat into work.",
    minutes: 11,
    blocks: [
      {
        type: "text",
        heading: "The second law",
        body: [
          "The first law says energy is conserved. The second law says something subtler: in an isolated system, total **entropy** never decreases. Heat flows spontaneously from hot to cold, never the reverse, unless work is done.",
          "Entropy change for heat Q transferred reversibly at absolute temperature T is **ΔS = Q / T**, measured in joules per kelvin (J/K). Statistically, entropy measures the number of microscopic arrangements consistent with a macroscopic state.",
        ],
      },
      {
        type: "formula",
        label: "Carnot efficiency",
        expr: "η_max = 1 − T_c / T_h",
        note: "Temperatures must be in kelvin. No engine operating between these two reservoirs can exceed this efficiency.",
      },
      {
        type: "example",
        title: "Worked example — a thermal power plant",
        problem:
          "Steam enters a turbine at 527 °C and the condenser is at 27 °C. What is the maximum possible efficiency?",
        steps: [
          "Convert to kelvin: T_h = 527 + 273 = 800 K, T_c = 27 + 273 = 300 K.",
          "η = 1 − 300/800 = 1 − 0.375 = 0.625.",
        ],
        answer: "62.5%. Real plants reach roughly 35–45% because of friction, finite heat transfer and other irreversibilities.",
      },
      {
        type: "activity",
        activity: {
          kind: "calculator",
          id: "carnot",
          title: "Carnot efficiency explorer",
          description: "Set the hot and cold reservoir temperatures (°C) to see the theoretical ceiling.",
        },
      },
      {
        type: "facts",
        items: [
          "A Carnot cycle consists of two isothermal and two adiabatic reversible processes.",
          "The third law: entropy of a perfect crystal approaches zero as T → 0 K, and absolute zero cannot be reached in a finite number of steps.",
          "Refrigerators and heat pumps are heat engines run in reverse; they need work input to move heat from cold to hot.",
        ],
      },
      {
        type: "takeaways",
        items: [
          "Entropy of an isolated system never decreases.",
          "Efficiency is limited by the temperature ratio, not by clever engineering alone.",
          "Always convert to kelvin before using thermodynamic formulas.",
        ],
      },
    ],
    questions: [
      {
        kind: "static",
        id: "sci-02-q1",
        difficulty: 1,
        prompt: "What is the SI unit of entropy?",
        options: ["J/K", "J·K", "W/K", "K/J"],
        answerIndex: 0,
        explanation: "ΔS = Q/T, so entropy has units of joules per kelvin.",
      },
      {
        kind: "static",
        id: "sci-02-q2",
        difficulty: 2,
        prompt: "An engine works between 600 K and 300 K. What is its maximum (Carnot) efficiency?",
        options: ["50%", "100%", "33%", "67%"],
        answerIndex: 0,
        explanation: "η = 1 − 300/600 = 0.5 = 50%.",
        verify: () => 1 - 300 / 600 === 0.5,
      },
      {
        kind: "static",
        id: "sci-02-q3",
        difficulty: 3,
        prompt:
          "A Carnot engine between 127 °C and 27 °C absorbs 2000 J from the hot reservoir per cycle. How much work does it do per cycle?",
        options: ["500 J", "1500 J", "425 J", "787 J"],
        answerIndex: 0,
        explanation: "T_h = 400 K, T_c = 300 K, η = 1 − 300/400 = 0.25. W = 0.25 × 2000 = 500 J.",
        verify: () => (1 - 300 / 400) * 2000 === 500,
      },
      {
        kind: "static",
        id: "sci-02-q4",
        difficulty: 2,
        prompt: "1200 J of heat flows reversibly into a reservoir held at 300 K. What is the reservoir's entropy change?",
        options: ["+4 J/K", "−4 J/K", "+0.25 J/K", "+360 000 J/K"],
        answerIndex: 0,
        explanation: "ΔS = Q/T = 1200/300 = +4 J/K (positive because heat enters).",
        verify: () => 1200 / 300 === 4,
      },
    ],
  },
  {
    id: "science-03",
    department: "science",
    chapter: "Molecular Biology",
    title: "The Central Dogma and Gene Editing",
    summary: "How information flows from DNA to RNA to protein — and how CRISPR-Cas9 lets scientists rewrite it.",
    minutes: 12,
    blocks: [
      {
        type: "text",
        heading: "From gene to protein",
        body: [
          "The **central dogma** of molecular biology describes the flow of genetic information: DNA is **replicated**, **transcribed** into messenger RNA (mRNA), and mRNA is **translated** into protein by ribosomes.",
          "DNA uses the bases A, T, G and C; RNA replaces thymine (T) with **uracil (U)**. Bases pair A–T (A–U in RNA) and G–C. Translation reads mRNA three bases at a time: each **codon** specifies one amino acid or a stop signal.",
          "With four bases and three positions there are 4³ = **64 codons**, encoding 20 standard amino acids plus 3 stop codons. AUG is the usual start codon and codes for methionine. Because several codons can code for the same amino acid, the code is described as **degenerate** (redundant).",
        ],
      },
      {
        type: "text",
        heading: "CRISPR-Cas9",
        body: [
          "CRISPR is a bacterial immune system repurposed as a genome-editing tool. A **guide RNA** (gRNA) of about 20 nucleotides directs the **Cas9** nuclease to a matching DNA sequence. Cas9 cuts both strands, but only if the target sits next to a short **PAM** sequence — NGG for the commonly used *Streptococcus pyogenes* Cas9.",
          "The cell repairs the break either by error-prone non-homologous end joining (often disrupting the gene) or by homology-directed repair using a supplied template (allowing precise edits). Jennifer Doudna and Emmanuelle Charpentier received the 2020 Nobel Prize in Chemistry for this method.",
        ],
      },
      {
        type: "activity",
        activity: {
          kind: "flashcards",
          title: "Flashcards — key terms",
          cards: [
            { front: "Transcription", back: "Synthesis of RNA from a DNA template by RNA polymerase (in the nucleus in eukaryotes)." },
            { front: "Translation", back: "Ribosomes read mRNA codons and assemble the corresponding amino-acid chain." },
            { front: "Codon", back: "A triplet of mRNA bases specifying one amino acid or a stop signal." },
            { front: "PAM", back: "Protospacer-adjacent motif: a short sequence (NGG for SpCas9) required next to the target for Cas9 to cut." },
            { front: "Guide RNA", back: "The RNA that base-pairs with target DNA and directs Cas9 to it." },
          ],
        },
      },
      {
        type: "example",
        title: "Worked example — transcribing a template strand",
        problem: "A DNA template strand reads 3′-TAC GGA TTC-5′. What mRNA is produced?",
        steps: [
          "mRNA is complementary to the template and is built 5′→3′.",
          "T→A, A→U, C→G, G→C: TAC → AUG, GGA → CCU, TTC → AAG.",
        ],
        answer: "5′-AUG CCU AAG-3′ — starting with the start codon AUG (methionine).",
      },
      {
        type: "takeaways",
        items: [
          "DNA → RNA → protein; RNA uses U instead of T.",
          "64 codons encode 20 amino acids and stop signals; the code is redundant.",
          "CRISPR-Cas9 is programmable: change the guide RNA to change the target.",
        ],
      },
    ],
    questions: [
      {
        kind: "static",
        id: "sci-03-q1",
        difficulty: 1,
        prompt: "Which base is found in RNA but not in DNA?",
        options: ["Uracil", "Thymine", "Adenine", "Cytosine"],
        answerIndex: 0,
        explanation: "RNA uses uracil in place of thymine.",
      },
      {
        kind: "static",
        id: "sci-03-q2",
        difficulty: 2,
        prompt: "How many distinct codons are possible in the standard genetic code?",
        options: ["64", "20", "61", "16"],
        answerIndex: 0,
        explanation: "4 bases at 3 positions: 4³ = 64 codons (61 sense codons plus 3 stop codons).",
        verify: () => 4 ** 3 === 64,
      },
      {
        kind: "static",
        id: "sci-03-q3",
        difficulty: 3,
        prompt: "For the widely used SpCas9 enzyme, what must lie immediately next to the DNA target for a cut to occur?",
        options: ["An NGG PAM sequence", "A TATA box", "A poly-A tail", "An AUG start codon"],
        answerIndex: 0,
        explanation: "SpCas9 requires the protospacer-adjacent motif NGG adjacent to the 20-nt target.",
      },
      {
        kind: "static",
        id: "sci-03-q4",
        difficulty: 3,
        prompt: "A DNA template strand reads 3′-TAC CGT-5′. What is the mRNA transcript?",
        options: ["5′-AUG GCA-3′", "5′-ATG GCA-3′", "5′-UAC CGU-3′", "5′-AUG CGU-3′"],
        answerIndex: 0,
        explanation: "Complement each base, using U for A: TAC → AUG, CGT → GCA.",
      },
    ],
  },
  {
    id: "science-04",
    department: "science",
    chapter: "Electronics",
    title: "Semiconductors and the Transistor",
    summary: "Band gaps, doping and p–n junctions: the physics that powers every chip.",
    minutes: 11,
    blocks: [
      {
        type: "text",
        heading: "Band theory in one page",
        body: [
          "In a solid, electron energy levels merge into **bands**. The highest filled band is the **valence band**; above it lies the **conduction band**. The energy gap between them, the **band gap**, decides whether a material conducts.",
          "Metals have overlapping bands. Insulators have large gaps (diamond ≈ 5.5 eV). **Semiconductors** have modest gaps — silicon ≈ **1.12 eV** at room temperature — so their conductivity can be engineered.",
        ],
      },
      {
        type: "text",
        heading: "Doping and junctions",
        body: [
          "Adding a group-15 element such as **phosphorus** gives silicon extra electrons: an **n-type** semiconductor. Adding a group-13 element such as **boron** creates electron vacancies called holes: a **p-type** semiconductor.",
          "Where p- and n-type regions meet, a **depletion region** forms and the junction conducts easily in one direction only — a diode. A **MOSFET** uses a voltage on an insulated gate to open or close a conducting channel; billions of them form a modern processor.",
          "**Moore's law** (Gordon Moore, 1965; revised 1975) observed that transistor counts on chips double roughly every two years.",
        ],
      },
      {
        type: "facts",
        items: [
          "The first point-contact transistor was demonstrated at Bell Labs in 1947 by Bardeen, Brattain and Shockley (Nobel Prize 1956).",
          "Gallium nitride (band gap ≈ 3.4 eV) enables blue LEDs and efficient power electronics.",
          "A photon can promote an electron across the gap only if its energy exceeds the band gap — the principle behind solar cells.",
        ],
      },
      {
        type: "activity",
        activity: {
          kind: "selfcheck",
          prompt: "Arsenic is in group 15. Doping silicon with arsenic produces…",
          options: ["an n-type semiconductor", "a p-type semiconductor", "an insulator", "a superconductor"],
          answerIndex: 0,
          explanation: "Group-15 dopants donate an extra electron, so the majority carriers are electrons: n-type.",
        },
      },
      {
        type: "takeaways",
        items: [
          "Band gap size separates conductors, semiconductors and insulators.",
          "Group-15 dopants → n-type; group-13 dopants → p-type.",
          "Transistors are voltage-controlled switches built from doped regions.",
        ],
      },
    ],
    questions: [
      {
        kind: "static",
        id: "sci-04-q1",
        difficulty: 1,
        prompt: "Doping silicon with boron produces which type of semiconductor?",
        options: ["p-type", "n-type", "intrinsic", "metallic"],
        answerIndex: 0,
        explanation: "Boron (group 13) has three valence electrons, creating holes: p-type.",
      },
      {
        kind: "static",
        id: "sci-04-q2",
        difficulty: 2,
        prompt: "Approximately what is the band gap of silicon at room temperature?",
        options: ["1.1 eV", "0.01 eV", "5.5 eV", "13.6 eV"],
        answerIndex: 0,
        explanation: "Silicon's band gap is about 1.12 eV. 5.5 eV is diamond; 13.6 eV is hydrogen's ionisation energy.",
      },
      {
        kind: "static",
        id: "sci-04-q3",
        difficulty: 3,
        prompt: "In a MOSFET, what controls whether current flows between source and drain?",
        options: [
          "The voltage applied to the insulated gate",
          "The current injected into the base",
          "The temperature of the substrate",
          "The magnetic field across the channel",
        ],
        answerIndex: 0,
        explanation: "A MOSFET is voltage-controlled: the gate voltage creates or removes a conducting channel. Base current controls a BJT.",
      },
      {
        kind: "static",
        id: "sci-04-q4",
        difficulty: 2,
        prompt: "Where and when was the first transistor demonstrated?",
        options: ["Bell Labs, 1947", "IBM, 1958", "Intel, 1971", "MIT, 1936"],
        answerIndex: 0,
        explanation: "Bardeen and Brattain demonstrated the point-contact transistor at Bell Labs in December 1947.",
      },
    ],
  },
  {
    id: "science-05",
    department: "science",
    chapter: "Electromagnetism",
    title: "Electromagnetic Waves and the Spectrum",
    summary: "From radio to gamma rays: one wave equation, many technologies.",
    minutes: 10,
    blocks: [
      {
        type: "text",
        heading: "Fields that travel",
        body: [
          "Faraday showed that a changing magnetic field induces an electric field (**Faraday's law**), and **Lenz's law** states that the induced current opposes the change that caused it. Maxwell added that a changing electric field produces a magnetic field. Together these imply self-sustaining **electromagnetic waves** that travel at c.",
          "All EM waves obey the same relation between speed, frequency and wavelength. They differ only in frequency, which determines how they interact with matter.",
        ],
      },
      { type: "formula", label: "Wave equation", expr: "c = f · λ", note: "c ≈ 3.0 × 10⁸ m/s in vacuum." },
      { type: "diagram", id: "em-spectrum", caption: "The electromagnetic spectrum, ordered by increasing frequency (decreasing wavelength)." },
      {
        type: "example",
        title: "Worked example — FM radio",
        problem: "An FM station broadcasts at 100 MHz. What is the wavelength?",
        steps: ["λ = c / f = (3.0 × 10⁸) / (1.0 × 10⁸)", "λ = 3.0 m"],
        answer: "3 metres — which is why FM antennas are around a metre long (a fraction of the wavelength).",
      },
      {
        type: "activity",
        activity: {
          kind: "calculator",
          id: "wave",
          title: "Frequency ↔ wavelength converter",
          description: "Enter a frequency to find the wavelength and the region of the spectrum.",
        },
      },
      {
        type: "takeaways",
        items: [
          "Changing magnetic fields create electric fields and vice versa — the basis of EM waves.",
          "c = fλ connects frequency and wavelength for every EM wave.",
          "Higher frequency means shorter wavelength and more energetic photons.",
        ],
      },
    ],
    questions: [
      {
        kind: "static",
        id: "sci-05-q1",
        difficulty: 1,
        prompt: "Which of these has the highest frequency?",
        options: ["Gamma rays", "Visible light", "Microwaves", "Radio waves"],
        answerIndex: 0,
        explanation: "Order of increasing frequency: radio < microwave < infrared < visible < UV < X-ray < gamma.",
      },
      {
        kind: "static",
        id: "sci-05-q2",
        difficulty: 2,
        prompt: "What is the wavelength of a 2.4 GHz Wi-Fi signal (take c = 3 × 10⁸ m/s)?",
        options: ["12.5 cm", "1.25 cm", "125 cm", "7.2 m"],
        answerIndex: 0,
        explanation: "λ = 3 × 10⁸ / 2.4 × 10⁹ = 0.125 m = 12.5 cm.",
        verify: () => Math.abs(3e8 / 2.4e9 - 0.125) < 1e-12,
      },
      {
        kind: "static",
        id: "sci-05-q3",
        difficulty: 3,
        prompt: "A magnet is pushed into a coil. According to Lenz's law, the induced current…",
        options: [
          "creates a field that opposes the magnet's approach",
          "creates a field that attracts the magnet further in",
          "flows only after the magnet stops moving",
          "is independent of the magnet's speed",
        ],
        answerIndex: 0,
        explanation:
          "Lenz's law: the induced current opposes the change in flux. Faster motion gives larger EMF (Faraday's law), and no current is induced once motion stops.",
      },
      {
        kind: "static",
        id: "sci-05-q4",
        difficulty: 2,
        prompt: "Who first unified electricity, magnetism and light in a single set of equations?",
        options: ["James Clerk Maxwell", "Michael Faraday", "Heinrich Hertz", "Nikola Tesla"],
        answerIndex: 0,
        explanation: "Maxwell's equations (1860s) predicted EM waves; Hertz confirmed them experimentally in 1887.",
      },
    ],
  },
  {
    id: "science-06",
    department: "science",
    chapter: "Modern Physics",
    title: "Photons and the Photoelectric Effect",
    summary: "Light arrives in packets: the experiment that launched quantum theory.",
    minutes: 11,
    blocks: [
      {
        type: "text",
        heading: "A puzzle classical physics could not solve",
        body: [
          "Shining light on a metal can eject electrons. Classical wave theory predicted that brighter light of any colour should eventually eject electrons. Experiment showed otherwise: below a **threshold frequency**, no electrons emerge no matter how intense the light.",
          "In 1905 Einstein explained this by treating light as **photons**, each carrying energy **E = hf**. One photon gives all its energy to one electron. If hf is less than the metal's **work function φ**, nothing happens. Intensity changes the number of photons, not their energy. Einstein's Nobel Prize (1921) was awarded for this work.",
        ],
      },
      {
        type: "formula",
        label: "Einstein's photoelectric equation",
        expr: "KE_max = h·f − φ",
        note: "h = 6.626 × 10⁻³⁴ J·s = 4.136 × 10⁻¹⁵ eV·s. Threshold frequency f₀ = φ / h.",
      },
      {
        type: "example",
        title: "Worked example",
        problem: "Light of photon energy 5.0 eV strikes sodium (φ = 2.3 eV). What is the maximum kinetic energy of the emitted electrons?",
        steps: ["KE_max = E − φ = 5.0 − 2.3", "KE_max = 2.7 eV"],
        answer: "2.7 eV. The stopping potential needed to halt them is therefore 2.7 V.",
      },
      {
        type: "activity",
        activity: {
          kind: "calculator",
          id: "photon",
          title: "Photon energy and emission",
          description: "Choose a wavelength and a work function to see whether electrons are emitted.",
        },
      },
      {
        type: "takeaways",
        items: [
          "Light energy is quantised: E = hf per photon.",
          "Emission depends on frequency (colour), not intensity.",
          "Intensity controls how many electrons are emitted, once above threshold.",
        ],
      },
    ],
    questions: [
      {
        kind: "static",
        id: "sci-06-q1",
        difficulty: 1,
        prompt: "Increasing the intensity of light above the threshold frequency increases…",
        options: [
          "the number of emitted electrons",
          "the maximum kinetic energy of each electron",
          "the work function of the metal",
          "the threshold frequency",
        ],
        answerIndex: 0,
        explanation: "More intense light delivers more photons per second, hence more electrons; each photon's energy is unchanged.",
      },
      {
        kind: "static",
        id: "sci-06-q2",
        difficulty: 2,
        prompt: "Photons of energy 4.5 eV hit a metal with work function 2.0 eV. What stopping potential is required?",
        options: ["2.5 V", "6.5 V", "2.0 V", "4.5 V"],
        answerIndex: 0,
        explanation: "KE_max = 4.5 − 2.0 = 2.5 eV, so a stopping potential of 2.5 V halts the fastest electrons.",
        verify: () => 4.5 - 2.0 === 2.5,
      },
      {
        kind: "static",
        id: "sci-06-q3",
        difficulty: 3,
        prompt:
          "Using hc ≈ 1240 eV·nm, what is the threshold wavelength for a metal with work function 3.1 eV?",
        options: ["400 nm", "248 nm", "620 nm", "3844 nm"],
        answerIndex: 0,
        explanation: "λ₀ = hc/φ = 1240/3.1 = 400 nm. Longer wavelengths will not eject electrons.",
        verify: () => Math.abs(1240 / 3.1 - 400) < 1e-9,
      },
      {
        kind: "static",
        id: "sci-06-q4",
        difficulty: 2,
        prompt: "For what did Albert Einstein receive the 1921 Nobel Prize in Physics?",
        options: [
          "His explanation of the photoelectric effect",
          "The theory of special relativity",
          "The theory of general relativity",
          "The discovery of the electron",
        ],
        answerIndex: 0,
        explanation: "The citation was for 'his services to Theoretical Physics, and especially for his discovery of the law of the photoelectric effect'.",
      },
    ],
  },
];
