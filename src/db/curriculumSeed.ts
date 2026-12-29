import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  chapters,
  examQuestions,
  examSections,
  exams,
  questionAnswerKeys,
  questionOptions,
  questions,
  subjects,
} from './schema.ts';

interface SeedSubject {
  code: string;
  name: string;
  category: 'jee_main' | 'jee_advanced' | 'olympiad';
  grade: 6 | 9;
  description: string;
  displayOrder: number;
  chapters: string[];
}

const CURRICULUM_SUBJECTS: SeedSubject[] = [
  // Grade 6 — JEE Main Foundation
  {
    code: 'G6-JM-PHY',
    name: 'Physics',
    category: 'jee_main',
    grade: 6,
    description: 'Motion, light, electricity, magnets, and measurement fundamentals.',
    displayOrder: 1,
    chapters: ['Motion and Measurement', 'Light, Shadows and Reflections', 'Electricity and Circuits', 'Fun with Magnets'],
  },
  {
    code: 'G6-JM-CHE',
    name: 'Chemistry',
    category: 'jee_main',
    grade: 6,
    description: 'Sorting materials, separation methods, changes, air and water.',
    displayOrder: 2,
    chapters: ['Sorting Materials into Groups', 'Separation of Substances', 'Changes Around Us', 'Air and Water'],
  },
  {
    code: 'G6-JM-MAT',
    name: 'Mathematics',
    category: 'jee_main',
    grade: 6,
    description: 'Number systems, integers, fractions, basic algebra, and geometry.',
    displayOrder: 3,
    chapters: ['Knowing Our Numbers', 'Integers and Fractions', 'Algebra Fundamentals', 'Mensuration and Geometry'],
  },
  // Grade 6 — JEE Advanced Foundation
  {
    code: 'G6-JA-PHY',
    name: 'Physics',
    category: 'jee_advanced',
    grade: 6,
    description: 'Multi-concept problem solving in mechanics, optics, and circuits.',
    displayOrder: 1,
    chapters: ['Relative Speed & Motion', 'Simple Circuits & Switches', 'Optical Shadows & Pinhole'],
  },
  {
    code: 'G6-JA-CHE',
    name: 'Chemistry',
    category: 'jee_advanced',
    grade: 6,
    description: 'Analytical reasoning on mixtures, physical vs chemical changes.',
    displayOrder: 2,
    chapters: ['Multi-Step Separation', 'States & Phase Transitions'],
  },
  {
    code: 'G6-JA-MAT',
    name: 'Mathematics',
    category: 'jee_advanced',
    grade: 6,
    description: 'Proof-flavored arithmetic, ratio puzzles, and multi-correct geometry.',
    displayOrder: 3,
    chapters: ['Number Theory Foundations', 'Ratio, Proportion & Unitary', 'Composite Areas'],
  },
  // Grade 6 — Olympiad
  {
    code: 'G6-OLY-MAT',
    name: 'Mathematics',
    category: 'olympiad',
    grade: 6,
    description: 'Non-routine number puzzles, divisibility, combinatorics, and geometry.',
    displayOrder: 1,
    chapters: ['Number Patterns & Primes', 'Fractions & Percentages', 'Counting & Geometry'],
  },
  {
    code: 'G6-OLY-SCI',
    name: 'Science',
    category: 'olympiad',
    grade: 6,
    description: 'Conceptual science inquiry spanning biology, physics, and chemistry.',
    displayOrder: 2,
    chapters: ['Living Organisms & Adaptations', 'Energy, Light & Circuits', 'Materials & Environment'],
  },
  {
    code: 'G6-OLY-LOG',
    name: 'Logical Reasoning',
    category: 'olympiad',
    grade: 6,
    description: 'Series completion, coding-decoding, directions, and analytical puzzles.',
    displayOrder: 3,
    chapters: ['Number & Letter Series', 'Coding-Decoding', 'Direction Sense & Blood Relations'],
  },

  // Grade 9 — JEE Main Foundation
  {
    code: 'G9-JM-PHY',
    name: 'Physics',
    category: 'jee_main',
    grade: 9,
    description: 'Kinematics, laws of motion, gravitation, work-energy, and sound.',
    displayOrder: 1,
    chapters: ['Kinematics & Motion', 'Force and Laws of Motion', 'Gravitation', 'Work, Energy and Power', 'Sound'],
  },
  {
    code: 'G9-JM-CHE',
    name: 'Chemistry',
    category: 'jee_main',
    grade: 9,
    description: 'Matter, solutions, atoms and molecules, mole concept, and atomic structure.',
    displayOrder: 2,
    chapters: ['Matter in Our Surroundings', 'Atoms and Molecules', 'Mole Concept', 'Structure of the Atom'],
  },
  {
    code: 'G9-JM-MAT',
    name: 'Mathematics',
    category: 'jee_main',
    grade: 9,
    description: 'Polynomials, linear equations, triangles, circles, statistics, and surface areas.',
    displayOrder: 3,
    chapters: ['Number Systems & Surds', 'Polynomials', 'Coordinate Geometry', 'Triangles and Circles', 'Surface Areas and Volumes'],
  },
  // Grade 9 — JEE Advanced Foundation
  {
    code: 'G9-JA-PHY',
    name: 'Physics',
    category: 'jee_advanced',
    grade: 9,
    description: 'Rigorous multi-correct and numerical mechanics and energy problems.',
    displayOrder: 1,
    chapters: ['Graphs & Relative Motion', 'Momentum & Impulse', 'Work-Energy Theorem'],
  },
  {
    code: 'G9-JA-CHE',
    name: 'Chemistry',
    category: 'jee_advanced',
    grade: 9,
    description: 'Quantitative stoichiometry, limiting reagents, and Bohr model energetics.',
    displayOrder: 2,
    chapters: ['Stoichiometry & Limiting Reagent', 'Quantum & Bohr Model Basics'],
  },
  {
    code: 'G9-JA-MAT',
    name: 'Mathematics',
    category: 'jee_advanced',
    grade: 9,
    description: 'Algebraic identities, inequalities, cyclic quadrilaterals, and integer problems.',
    displayOrder: 3,
    chapters: ['Algebraic Identities & Roots', 'Inequalities', 'Circle Theorems'],
  },
  // Grade 9 — Olympiad
  {
    code: 'G9-OLY-MAT',
    name: 'Mathematics',
    category: 'olympiad',
    grade: 9,
    description: 'Regional Olympiad style algebra, number theory, combinatorics, and geometry.',
    displayOrder: 1,
    chapters: ['Modular Arithmetic & Primes', 'Functional & Polynomial Puzzles', 'Euclidean Geometry'],
  },
  {
    code: 'G9-OLY-SCI',
    name: 'Science',
    category: 'olympiad',
    grade: 9,
    description: 'Analytical physics, quantitative chemistry, and cellular biology.',
    displayOrder: 2,
    chapters: ['Mechanics & Fluids', 'Chemical Calculations', 'Cell Structure & Genetics Basics'],
  },
  {
    code: 'G9-OLY-LOG',
    name: 'Logical Reasoning',
    category: 'olympiad',
    grade: 9,
    description: 'Syllogisms, seating arrangements, mathematical operations, and data sufficiency.',
    displayOrder: 3,
    chapters: ['Analytical Puzzles & Seating', 'Syllogisms & Deductions', 'Mathematical Reasoning'],
  },
];

interface SeedQuestion {
  subjectCode: string;
  chapterName: string;
  topic: string;
  questionType: 'single_choice' | 'multiple_choice' | 'numerical';
  difficulty: 'easy' | 'medium' | 'hard';
  prompt: string;
  options?: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }>;
  correctOptionKeys?: string[];
  correctNumericalAnswer?: number;
  explanation: string;
  correctMarks: number;
  incorrectMarks: number;
  sourceName: string;
}

const PRACTICE_QUESTIONS: SeedQuestion[] = [
  // Grade 6 JEE Main Foundation
  {
    subjectCode: 'G6-JM-PHY',
    chapterName: 'Motion and Measurement',
    topic: 'Speed & Distance',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt: 'A cyclist travels a distance of $18\\text{ km}$ in $45\\text{ minutes}$ at a steady speed. What is the speed of the cyclist in $\\text{m/s}$?',
    options: [
      { key: 'A', text: '$4.5\\text{ m/s}$' },
      { key: 'B', text: '$6.67\\text{ m/s}$' },
      { key: 'C', text: '$8.0\\text{ m/s}$' },
      { key: 'D', text: '$10.0\\text{ m/s}$' },
    ],
    correctOptionKeys: ['B'],
    explanation: 'Convert distance to metres: $18\\text{ km} = 18000\\text{ m}$. Convert time to seconds: $45\\text{ min} = 45 \\times 60 = 2700\\text{ s}$. Therefore, $v = \\frac{18000}{2700} = \\frac{20}{3} \\approx 6.67\\text{ m/s}$.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G6-JM-PHY',
    chapterName: 'Light, Shadows and Reflections',
    topic: 'Pinhole Camera',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: 'Which statement accurately describes the image formed by a simple pinhole camera?',
    options: [
      { key: 'A', text: 'Upright and always magnified' },
      { key: 'B', text: 'Inverted and formed because light travels in straight lines' },
      { key: 'C', text: 'Black and white only, regardless of the object colour' },
      { key: 'D', text: 'Formed only when a convex lens is placed at the pinhole' },
    ],
    correctOptionKeys: ['B'],
    explanation: 'Light rays from the top of the object travel straight through the pinhole to the bottom of the screen, and rays from the bottom travel to the top, creating an inverted real image of the object.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G6-JM-CHE',
    chapterName: 'Separation of Substances',
    topic: 'Mixtures & Separation',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt: 'To separate a mixture containing sand, common salt, and iron filings, which sequence of steps works best?',
    options: [
      { key: 'A', text: 'Evaporation, filtration, magnetic separation' },
      { key: 'B', text: 'Magnetic separation, dissolving in water + filtration, evaporation' },
      { key: 'C', text: 'Sieving, decantation, condensation' },
      { key: 'D', text: 'Handpicking, evaporation, filtration' },
    ],
    correctOptionKeys: ['B'],
    explanation: 'First pull out the iron filings with a magnet. Next add water so salt dissolves while sand remains insoluble; filter to remove sand. Finally evaporate the water to recover pure common salt.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G6-JM-CHE',
    chapterName: 'Changes Around Us',
    topic: 'Physical vs Chemical Changes',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: 'Which of the following is an irreversible chemical change?',
    options: [
      { key: 'A', text: 'Melting of solid wax' },
      { key: 'B', text: 'Dissolving sugar in warm water' },
      { key: 'C', text: 'Burning of a dry wooden stick to form ash and smoke' },
      { key: 'D', text: 'Rolling dough into a flat circular sheet' },
    ],
    correctOptionKeys: ['C'],
    explanation: 'Burning wood produces entirely new substances (ash, carbon dioxide, water vapour) and cannot be reversed to recover the original wood.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G6-JM-MAT',
    chapterName: 'Integers and Fractions',
    topic: 'Integer Operations',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt: 'Evaluate the expression: $(-18) + 27 - (-9) + (-14)$.',
    options: [
      { key: 'A', text: '$4$' },
      { key: 'B', text: '$-4$' },
      { key: 'C', text: '$14$' },
      { key: 'D', text: '$22$' },
    ],
    correctOptionKeys: ['A'],
    explanation: 'Compute step by step: $(-18) + 27 = 9$. Subtracting $-9$ adds $9$: $9 + 9 = 18$. Then $18 + (-14) = 4$.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G6-JM-MAT',
    chapterName: 'Mensuration and Geometry',
    topic: 'Area & Perimeter',
    questionType: 'numerical',
    difficulty: 'medium',
    prompt: 'A rectangular park is $35\\text{ m}$ long and $20\\text{ m}$ wide. A runner completes $3$ full laps around its outer boundary. How many metres does the runner cover in total?',
    correctNumericalAnswer: 330,
    explanation: 'Perimeter of the rectangle is $P = 2(l + b) = 2(35 + 20) = 2(55) = 110\\text{ m}$. For $3$ laps, total distance $= 3 \\times 110 = 330\\text{ m}$.',
    correctMarks: 4,
    incorrectMarks: 0,
    sourceName: 'EXAM ARENA Original Practice',
  },

  // Grade 6 Olympiad
  {
    subjectCode: 'G6-OLY-MAT',
    chapterName: 'Number Patterns & Primes',
    topic: 'LCM & Factors',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: 'Three bells ring at intervals of $12$, $15$, and $18$ minutes respectively. If they all ring together at $8{:}00\\text{ AM}$, when will they next ring together?',
    options: [
      { key: 'A', text: '$10{:}00\\text{ AM}$' },
      { key: 'B', text: '$10{:}30\\text{ AM}$' },
      { key: 'C', text: '$11{:}00\\text{ AM}$' },
      { key: 'D', text: '$11{:}30\\text{ AM}$' },
    ],
    correctOptionKeys: ['C'],
    explanation: 'Find $\\operatorname{LCM}(12, 15, 18)$. Prime factorisations: $12 = 2^2 \\cdot 3$, $15 = 3 \\cdot 5$, $18 = 2 \\cdot 3^2$. Thus $\\operatorname{LCM} = 2^2 \\cdot 3^2 \\cdot 5 = 180\\text{ minutes} = 3\\text{ hours}$. Adding $3$ hours to $8{:}00\\text{ AM}$ gives $11{:}00\\text{ AM}$.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G6-OLY-MAT',
    chapterName: 'Counting & Geometry',
    topic: 'Angles in a Triangle',
    questionType: 'numerical',
    difficulty: 'medium',
    prompt: 'The angles of a triangle are in the ratio $2 : 3 : 4$. Find the measure of the largest angle in degrees.',
    correctNumericalAnswer: 80,
    explanation: 'Let the angles be $2x, 3x, 4x$. Since $2x + 3x + 4x = 180^\\circ$, we have $9x = 180^\\circ \\implies x = 20^\\circ$. The largest angle is $4x = 80^\\circ$.',
    correctMarks: 4,
    incorrectMarks: 0,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G6-OLY-SCI',
    chapterName: 'Energy, Light & Circuits',
    topic: 'Conductors & Insulators',
    questionType: 'multiple_choice',
    difficulty: 'medium',
    prompt: 'Which of the following materials will complete a simple electric circuit so that a bulb glows? (Select ALL correct options.)',
    options: [
      { key: 'A', text: 'Graphite pencil lead' },
      { key: 'B', text: 'Dry wooden toothpick' },
      { key: 'C', text: 'Aluminium foil strip' },
      { key: 'D', text: 'Rubber eraser' },
    ],
    correctOptionKeys: ['A', 'C'],
    explanation: 'Graphite (carbon allotrope) and aluminium foil are electrical conductors and allow current to flow. Dry wood and rubber are insulators.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G6-OLY-LOG',
    chapterName: 'Number & Letter Series',
    topic: 'Number Sequences',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt: 'Find the missing term in the number pattern: $3, 7, 15, 31, 63, ?$',
    options: [
      { key: 'A', text: '$95$' },
      { key: 'B', text: '$111$' },
      { key: 'C', text: '$127$' },
      { key: 'D', text: '$131$' },
    ],
    correctOptionKeys: ['C'],
    explanation: 'Each term follows the rule $a_{n+1} = 2a_n + 1$. Thus after $63$, the next term is $2(63) + 1 = 127$.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G6-OLY-LOG',
    chapterName: 'Direction Sense & Blood Relations',
    topic: 'Directions',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: 'Riya walks $10\\text{ m}$ North, turns right and walks $6\\text{ m}$, then turns right again and walks $10\\text{ m}$. How far and in which direction is she from her starting point?',
    options: [
      { key: 'A', text: '$6\\text{ m}$ East' },
      { key: 'B', text: '$6\\text{ m}$ West' },
      { key: 'C', text: '$10\\text{ m}$ North' },
      { key: 'D', text: '$16\\text{ m}$ East' },
    ],
    correctOptionKeys: ['A'],
    explanation: 'The $10\\text{ m}$ North and $10\\text{ m}$ South displacements cancel out, leaving a net displacement of $6\\text{ m}$ East of the starting point.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },

  // Grade 6 JEE Advanced Foundation
  {
    subjectCode: 'G6-JA-MAT',
    chapterName: 'Number Theory Foundations',
    topic: 'Divisibility Properties',
    questionType: 'multiple_choice',
    difficulty: 'hard',
    prompt: 'Consider the four-digit number $4A2B$. If it is divisible by both $5$ and $9$, which of the following pairs $(A, B)$ are possible? (Select ALL correct options.)',
    options: [
      { key: 'A', text: '$(3, 0)$' },
      { key: 'B', text: '$(7, 5)$' },
      { key: 'C', text: '$(2, 0)$' },
      { key: 'D', text: '$(2, 5)$' },
    ],
    correctOptionKeys: ['A', 'B'],
    explanation: 'Divisibility by $5$ implies $B \\in \\{0, 5\\}$. Divisibility by $9$ requires $4 + A + 2 + B = 6 + A + B$ to be a multiple of $9$. If $B = 0$, $6 + A = 9 \\implies A = 3$. If $B = 5$, $11 + A = 18 \\implies A = 7$. Both $(3, 0)$ and $(7, 5)$ satisfy the condition.',
    correctMarks: 4,
    incorrectMarks: -2,
    sourceName: 'EXAM ARENA Original Practice',
  },

  // Grade 9 JEE Main Foundation
  {
    subjectCode: 'G9-JM-PHY',
    chapterName: 'Kinematics & Motion',
    topic: 'Equations of Motion',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: 'A car starts from rest and accelerates uniformly at $a = 2.5\\text{ m/s}^2$ for $8\\text{ s}$. What distance does it cover during this interval?',
    options: [
      { key: 'A', text: '$40\\text{ m}$' },
      { key: 'B', text: '$60\\text{ m}$' },
      { key: 'C', text: '$80\\text{ m}$' },
      { key: 'D', text: '$100\\text{ m}$' },
    ],
    correctOptionKeys: ['C'],
    explanation: 'Using $s = ut + \\frac{1}{2}at^2$ with $u = 0$, $a = 2.5\\text{ m/s}^2$, $t = 8\\text{ s}$: $s = 0 + \\frac{1}{2}(2.5)(64) = 80\\text{ m}$.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G9-JM-PHY',
    chapterName: 'Force and Laws of Motion',
    topic: 'Newton’s Second Law',
    questionType: 'numerical',
    difficulty: 'medium',
    prompt: 'A net horizontal force of $36\\text{ N}$ acts on a crate of mass $9\\text{ kg}$ initially at rest on a frictionless floor. What is its velocity (in $\\text{m/s}$) after $5\\text{ s}$?',
    correctNumericalAnswer: 20,
    explanation: 'Acceleration $a = \\frac{F}{m} = \\frac{36}{9} = 4\\text{ m/s}^2$. Final velocity $v = u + at = 0 + 4 \\times 5 = 20\\text{ m/s}$.',
    correctMarks: 4,
    incorrectMarks: 0,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G9-JM-CHE',
    chapterName: 'Mole Concept',
    topic: 'Molar Mass',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: 'How many moles of oxygen molecules ($\\text{O}_2$) are present in $64\\text{ g}$ of pure oxygen gas? (Atomic mass of $\\text{O} = 16\\text{ u}$)',
    options: [
      { key: 'A', text: '$1\\text{ mol}$' },
      { key: 'B', text: '$2\\text{ mol}$' },
      { key: 'C', text: '$3\\text{ mol}$' },
      { key: 'D', text: '$4\\text{ mol}$' },
    ],
    correctOptionKeys: ['B'],
    explanation: 'The molar mass of $\\text{O}_2$ is $2 \\times 16 = 32\\text{ g/mol}$. Therefore, $n = \\frac{64\\text{ g}}{32\\text{ g/mol}} = 2\\text{ mol}$.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G9-JM-CHE',
    chapterName: 'Structure of the Atom',
    topic: 'Subatomic Particles',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt: 'An element has atomic number $17$ and mass number $35$. How many neutrons are present in the nucleus of this atom?',
    options: [
      { key: 'A', text: '$17$' },
      { key: 'B', text: '$18$' },
      { key: 'C', text: '$35$' },
      { key: 'D', text: '$52$' },
    ],
    correctOptionKeys: ['B'],
    explanation: 'The number of neutrons is $N = A - Z = 35 - 17 = 18$.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G9-JM-MAT',
    chapterName: 'Polynomials',
    topic: 'Remainder Theorem',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: 'When the polynomial $P(x) = x^3 - 3x^2 + 4x - 5$ is divided by $(x - 2)$, what is the remainder?',
    options: [
      { key: 'A', text: '$-1$' },
      { key: 'B', text: '$1$' },
      { key: 'C', text: '$3$' },
      { key: 'D', text: '$-5$' },
    ],
    correctOptionKeys: ['A'],
    explanation: 'By the Remainder Theorem, the remainder is $P(2) = 2^3 - 3(2^2) + 4(2) - 5 = 8 - 12 + 8 - 5 = -1$.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G9-JM-MAT',
    chapterName: 'Surface Areas and Volumes',
    topic: 'Right Circular Cone',
    questionType: 'single_choice',
    difficulty: 'hard',
    prompt: 'A right circular cone has base radius $r = 7\\text{ cm}$ and slant height $l = 25\\text{ cm}$. What is its volume? (Use $\\pi = \\frac{22}{7}$)',
    options: [
      { key: 'A', text: '$1232\\text{ cm}^3$' },
      { key: 'B', text: '$1284\\text{ cm}^3$' },
      { key: 'C', text: '$1848\\text{ cm}^3$' },
      { key: 'D', text: '$3696\\text{ cm}^3$' },
    ],
    correctOptionKeys: ['A'],
    explanation: 'First find height $h = \\sqrt{l^2 - r^2} = \\sqrt{625 - 49} = \\sqrt{576} = 24\\text{ cm}$. Then $V = \\frac{1}{3}\\pi r^2 h = \\frac{1}{3} \\cdot \\frac{22}{7} \\cdot 49 \\cdot 24 = 22 \\cdot 7 \\cdot 8 = 1232\\text{ cm}^3$.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },

  // Grade 9 JEE Advanced Foundation
  {
    subjectCode: 'G9-JA-PHY',
    chapterName: 'Work-Energy Theorem',
    topic: 'Conservative Systems',
    questionType: 'multiple_choice',
    difficulty: 'hard',
    prompt: 'A ball of mass $0.5\\text{ kg}$ is dropped from a height of $20\\text{ m}$ ($g = 10\\text{ m/s}^2$, neglecting air resistance). Which statements are true? (Select ALL correct options.)',
    options: [
      { key: 'A', text: 'Initial gravitational potential energy relative to the ground is $100\\text{ J}$.' },
      { key: 'B', text: 'Its speed just before hitting the ground is $20\\text{ m/s}$.' },
      { key: 'C', text: 'Halfway down ($10\\text{ m}$), its kinetic energy is $25\\text{ J}$.' },
      { key: 'D', text: 'Total mechanical energy remains constant at $100\\text{ J}$ throughout the fall.' },
    ],
    correctOptionKeys: ['A', 'B', 'D'],
    explanation: '$PE_i = mgh = 0.5 \\times 10 \\times 20 = 100\\text{ J}$. Just before impact, $v = \\sqrt{2gh} = \\sqrt{400} = 20\\text{ m/s}$. Halfway down, $PE = 50\\text{ J}$ so $KE = 50\\text{ J}$ (not $25\\text{ J}$). By conservation of mechanical energy, total energy stays $100\\text{ J}$.',
    correctMarks: 4,
    incorrectMarks: -2,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G9-JA-CHE',
    chapterName: 'Stoichiometry & Limiting Reagent',
    topic: 'Limiting Reagent',
    questionType: 'numerical',
    difficulty: 'hard',
    prompt: 'In the reaction $2\\text{H}_2 + \\text{O}_2 \\rightarrow 2\\text{H}_2\\text{O}$, if $6\\text{ g}$ of $\\text{H}_2$ reacts with $32\\text{ g}$ of $\\text{O}_2$, how many grams of water ($\\text{H}_2\\text{O}$) are produced? (Atomic masses: $\\text{H}=1$, $\\text{O}=16$)',
    correctNumericalAnswer: 36,
    explanation: 'Moles of $\\text{H}_2 = 6/2 = 3\\text{ mol}$. Moles of $\\text{O}_2 = 32/32 = 1\\text{ mol}$. Since $1\\text{ mol } \\text{O}_2$ needs only $2\\text{ mol } \\text{H}_2$, $\\text{O}_2$ is the limiting reagent and produces $2\\text{ mol } \\text{H}_2\\text{O}$. Mass $= 2 \\times 18 = 36\\text{ g}$.',
    correctMarks: 4,
    incorrectMarks: 0,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G9-JA-MAT',
    chapterName: 'Algebraic Identities & Roots',
    topic: 'Symmetric Identities',
    questionType: 'numerical',
    difficulty: 'hard',
    prompt: 'If $x + \\frac{1}{x} = 5$, compute the exact value of $x^3 + \\frac{1}{x^3}$.',
    correctNumericalAnswer: 110,
    explanation: 'Cube both sides: $\\left(x + \\frac{1}{x}\\right)^3 = x^3 + \\frac{1}{x^3} + 3\\left(x + \\frac{1}{x}\\right)$. Thus $125 = x^3 + \\frac{1}{x^3} + 3(5) \\implies x^3 + \\frac{1}{x^3} = 125 - 15 = 110$.',
    correctMarks: 4,
    incorrectMarks: 0,
    sourceName: 'EXAM ARENA Original Practice',
  },

  // Grade 9 Olympiad
  {
    subjectCode: 'G9-OLY-MAT',
    chapterName: 'Modular Arithmetic & Primes',
    topic: 'Remainders & Powers',
    questionType: 'single_choice',
    difficulty: 'hard',
    prompt: 'What is the remainder when $7^{100}$ is divided by $5$?',
    options: [
      { key: 'A', text: '$0$' },
      { key: 'B', text: '$1$' },
      { key: 'C', text: '$2$' },
      { key: 'D', text: '$4$' },
    ],
    correctOptionKeys: ['B'],
    explanation: 'Note that $7 \\equiv 2 \\pmod{5}$, so $7^2 \\equiv 4 \\equiv -1 \\pmod{5}$. Therefore $7^{100} = (7^2)^{50} \\equiv (-1)^{50} = 1 \\pmod{5}$.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G9-OLY-SCI',
    chapterName: 'Cell Structure & Genetics Basics',
    topic: 'Cellular Organelles',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt: 'Which organelle is responsible for synthesizing ATP via aerobic cellular respiration in eukaryotic cells?',
    options: [
      { key: 'A', text: 'Golgi apparatus' },
      { key: 'B', text: 'Mitochondrion' },
      { key: 'C', text: 'Smooth endoplasmic reticulum' },
      { key: 'D', text: 'Central vacuole' },
    ],
    correctOptionKeys: ['B'],
    explanation: 'Mitochondria carry out oxidative phosphorylation and the citric acid cycle, generating most of the cell’s ATP.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },
  {
    subjectCode: 'G9-OLY-LOG',
    chapterName: 'Syllogisms & Deductions',
    topic: 'Logical Inference',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: 'Statements: (1) All scientists are curious. (2) Some curious people are musicians. Which conclusion logically follows?',
    options: [
      { key: 'A', text: 'All scientists are definitely musicians.' },
      { key: 'B', text: 'No musician is a scientist.' },
      { key: 'C', text: 'Neither (A) nor (B) necessarily follows.' },
      { key: 'D', text: 'All curious people are scientists.' },
    ],
    correctOptionKeys: ['C'],
    explanation: 'The group of curious people who are musicians might or might not overlap with scientists, and curious people may include non-scientists. Thus neither definite conclusion follows.',
    correctMarks: 4,
    incorrectMarks: -1,
    sourceName: 'EXAM ARENA Original Practice',
  },
];

let curriculumReady = false;

export async function ensureCurriculumSeeded(): Promise<void> {
  if (curriculumReady) return;
  const [subCount] = await db.select({ count: sql<number>`count(*)::int` }).from(subjects);
  if ((subCount?.count ?? 0) > 0) {
    curriculumReady = true;
    return;
  }

  const subjectMap = new Map<string, number>();
  const chapterMap = new Map<string, number>();

  for (const s of CURRICULUM_SUBJECTS) {
    const [inserted] = await db
      .insert(subjects)
      .values({
        code: s.code,
        name: s.name,
        category: s.category,
        grade: s.grade,
        description: s.description,
        displayOrder: s.displayOrder,
      })
      .onConflictDoNothing({ target: subjects.code })
      .returning();

    let subjectRow = inserted;
    if (!subjectRow) {
      const [existing] = await db.select().from(subjects).where(eq(subjects.code, s.code)).limit(1);
      subjectRow = existing;
    }
    subjectMap.set(s.code, subjectRow.id);

    for (let i = 0; i < s.chapters.length; i++) {
      const chName = s.chapters[i];
      const [chInserted] = await db
        .insert(chapters)
        .values({
          subjectId: subjectRow.id,
          grade: s.grade,
          name: chName,
          displayOrder: i + 1,
        })
        .returning();
      chapterMap.set(`${s.code}::${chName}`, chInserted.id);
    }
  }

  // Insert verified practice questions & isolated answer keys
  const insertedQuestionIdsByCode = new Map<string, number[]>();

  for (const q of PRACTICE_QUESTIONS) {
    const subjectId = subjectMap.get(q.subjectCode);
    if (!subjectId) continue;
    const chapterId = chapterMap.get(`${q.subjectCode}::${q.chapterName}`) ?? null;
    const subDef = CURRICULUM_SUBJECTS.find((s) => s.code === q.subjectCode)!;

    const [createdQ] = await db
      .insert(questions)
      .values({
        grade: subDef.grade,
        category: subDef.category,
        subjectId,
        chapterId,
        topic: q.topic,
        questionType: q.questionType,
        difficulty: q.difficulty,
        prompt: q.prompt,
        defaultCorrectMarks: q.correctMarks,
        defaultIncorrectMarks: q.incorrectMarks,
        defaultUnattemptedMarks: 0,
        sourceName: q.sourceName,
        verificationStatus: 'verified',
        isDailyEligible: true,
      })
      .returning();

    if (q.options && q.options.length > 0) {
      await db.insert(questionOptions).values(
        q.options.map((o, idx) => ({
          questionId: createdQ.id,
          optionKey: o.key,
          optionText: o.text,
          displayOrder: idx + 1,
        }))
      );
    }

    await db.insert(questionAnswerKeys).values({
      questionId: createdQ.id,
      correctOptionKeys: q.correctOptionKeys ?? [],
      correctNumericalAnswer: q.correctNumericalAnswer ?? null,
      explanation: q.explanation,
    });

    const list = insertedQuestionIdsByCode.get(q.subjectCode) ?? [];
    list.push(createdQ.id);
    insertedQuestionIdsByCode.set(q.subjectCode, list);
  }

  // Create sample practice mock exams so students can start immediately
  const sampleExams = [
    {
      title: 'Grade 6 JEE Main-Style Foundation Mock 1',
      slug: 'g6-jee-main-foundation-mock-1',
      description: 'Age-appropriate foundation mock covering Physics, Chemistry, and Mathematics with single-correct and numerical items.',
      grade: 6,
      category: 'jee_main',
      examType: 'full_mock',
      durationMinutes: 20,
      defaultCorrectMarks: 4,
      defaultIncorrectMarks: -1,
      codes: ['G6-JM-PHY', 'G6-JM-CHE', 'G6-JM-MAT'],
      sectionNames: ['Physics', 'Chemistry', 'Mathematics'],
      isDailyChallenge: false,
    },
    {
      title: 'Grade 6 Olympiad Practice Challenge',
      slug: 'g6-olympiad-practice-challenge',
      description: 'Mixed Mathematics, Science, and Logical Reasoning problems crafted for Grade 6 Olympiad aspirants.',
      grade: 6,
      category: 'olympiad',
      examType: 'full_mock',
      durationMinutes: 20,
      defaultCorrectMarks: 4,
      defaultIncorrectMarks: -1,
      codes: ['G6-OLY-MAT', 'G6-OLY-SCI', 'G6-OLY-LOG'],
      sectionNames: ['Mathematics', 'Science', 'Logical Reasoning'],
      isDailyChallenge: true,
    },
    {
      title: 'Grade 6 JEE Advanced-Style Number Theory Drill',
      slug: 'g6-jee-advanced-number-theory-drill',
      description: 'Multi-correct analytical problem set focused on divisibility and reasoning.',
      grade: 6,
      category: 'jee_advanced',
      examType: 'topic_wise',
      durationMinutes: 10,
      defaultCorrectMarks: 4,
      defaultIncorrectMarks: -2,
      codes: ['G6-JA-MAT'],
      sectionNames: ['Mathematics'],
      isDailyChallenge: false,
    },
    {
      title: 'Grade 9 JEE Main-Style Foundation Mock 1',
      slug: 'g9-jee-main-foundation-mock-1',
      description: 'Realistic CBT mock covering Kinematics, Laws of Motion, Mole Concept, Atomic Structure, Polynomials, and Mensuration.',
      grade: 9,
      category: 'jee_main',
      examType: 'full_mock',
      durationMinutes: 25,
      defaultCorrectMarks: 4,
      defaultIncorrectMarks: -1,
      codes: ['G9-JM-PHY', 'G9-JM-CHE', 'G9-JM-MAT'],
      sectionNames: ['Physics', 'Chemistry', 'Mathematics'],
      isDailyChallenge: false,
    },
    {
      title: 'Grade 9 JEE Advanced-Style Concept Check',
      slug: 'g9-jee-advanced-concept-check',
      description: 'Multiple-correct and numerical-answer questions testing Work-Energy, Stoichiometry, and Symmetric Identities.',
      grade: 9,
      category: 'jee_advanced',
      examType: 'full_mock',
      durationMinutes: 18,
      defaultCorrectMarks: 4,
      defaultIncorrectMarks: -2,
      codes: ['G9-JA-PHY', 'G9-JA-CHE', 'G9-JA-MAT'],
      sectionNames: ['Physics', 'Chemistry', 'Mathematics'],
      isDailyChallenge: false,
    },
    {
      title: 'Grade 9 Olympiad Mixed Challenge',
      slug: 'g9-olympiad-mixed-challenge',
      description: 'Olympiad-inspired problems spanning modular arithmetic, cellular biology, and formal syllogisms.',
      grade: 9,
      category: 'olympiad',
      examType: 'full_mock',
      durationMinutes: 15,
      defaultCorrectMarks: 4,
      defaultIncorrectMarks: -1,
      codes: ['G9-OLY-MAT', 'G9-OLY-SCI', 'G9-OLY-LOG'],
      sectionNames: ['Mathematics', 'Science', 'Logical Reasoning'],
      isDailyChallenge: true,
    },
  ];

  for (const ex of sampleExams) {
    const qIds: Array<{ qId: number; sectionIdx: number }> = [];
    ex.codes.forEach((code, idx) => {
      const ids = insertedQuestionIdsByCode.get(code) ?? [];
      ids.forEach((qId) => qIds.push({ qId, sectionIdx: idx }));
    });
    if (qIds.length === 0) continue;

    const totalMarks = qIds.length * ex.defaultCorrectMarks;
    const [examRow] = await db
      .insert(exams)
      .values({
        title: ex.title,
        slug: ex.slug,
        description: ex.description,
        grade: ex.grade,
        category: ex.category,
        examType: ex.examType,
        durationMinutes: ex.durationMinutes,
        totalMarks,
        totalQuestions: qIds.length,
        defaultCorrectMarks: ex.defaultCorrectMarks,
        defaultIncorrectMarks: ex.defaultIncorrectMarks,
        defaultUnattemptedMarks: 0,
        resultReleaseMode: 'immediate',
        solutionsVisible: true,
        isPublished: true,
        isDailyChallenge: ex.isDailyChallenge,
        sourceAttribution: 'EXAM ARENA Original Practice',
        instructions:
          'Read each question carefully before answering. Use Save & Next to confirm your selection, or Mark for Review & Next to revisit later. The countdown timer is server-authoritative and submits automatically when time expires.',
      })
      .onConflictDoNothing({ target: exams.slug })
      .returning();

    if (!examRow) continue;

    const sectionIds: number[] = [];
    for (let i = 0; i < ex.sectionNames.length; i++) {
      const code = ex.codes[i];
      const [secRow] = await db
        .insert(examSections)
        .values({
          examId: examRow.id,
          name: ex.sectionNames[i],
          subjectId: subjectMap.get(code) ?? null,
          displayOrder: i + 1,
        })
        .returning();
      sectionIds.push(secRow.id);
    }

    await db.insert(examQuestions).values(
      qIds.map((item, orderIdx) => ({
        examId: examRow.id,
        sectionId: sectionIds[item.sectionIdx] ?? null,
        questionId: item.qId,
        questionOrder: orderIdx + 1,
      }))
    );
  }

  curriculumReady = true;
}
