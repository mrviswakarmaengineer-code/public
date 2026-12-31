import dotenv from 'dotenv';
dotenv.config();

import { and, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  examQuestions,
  exams,
  examSections,
  questionAnswerKeys,
  questionOptions,
  questions,
  subjects,
} from './schema.ts';

type SubjectName =
  | 'Mathematics'
  | 'Mental Ability'
  | 'Physics'
  | 'Chemistry'
  | 'Biology'
  | 'GK and Current Affairs';

interface SampleOption {
  key: 'A' | 'B' | 'C' | 'D';
  text: string;
  imageUrl?: string;
}

interface SampleQuestion {
  num: number;
  subject: SubjectName;
  topic: string;
  questionType:
    | 'single_choice'
    | 'assertion_reason'
    | 'match_following'
    | 'diagram_based'
    | 'logical_reasoning'
    | 'data_interpretation';
  difficulty: 'easy' | 'medium' | 'hard';
  prompt: string;
  imageUrl?: string;
  diagramCaption?: string;
  options: SampleOption[];
  correctKey: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  page: string;
}

const D1_QUESTIONS: SampleQuestion[] = [
  // Mathematics (1–6)
  {
    num: 1,
    subject: 'Mathematics',
    topic: 'Number Systems & Surds',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: 'If $x = 3 + 2\\sqrt{2}$, then the value of $x^2 + \\frac{1}{x^2}$ will be:',
    options: [
      { key: 'A', text: '35' },
      { key: 'B', text: '32' },
      { key: 'C', text: '36' },
      { key: 'D', text: '34' },
    ],
    correctKey: 'D',
    explanation:
      'Rationalizing $\\frac{1}{x} = \\frac{1}{3+2\\sqrt{2}} = 3 - 2\\sqrt{2}$. Hence $x + \\frac{1}{x} = 6$, so $x^2 + \\frac{1}{x^2} = (x + \\frac{1}{x})^2 - 2 = 36 - 2 = 34$.',
    page: 'p. 1',
  },
  {
    num: 2,
    subject: 'Mathematics',
    topic: 'Circles & Mensuration',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt:
      'A circle is inscribed in a given square and another circle is circumscribed about the square. What is the ratio of the area of the inscribed circle to that of the circumscribed circle?',
    options: [
      { key: 'A', text: '2:3' },
      { key: 'B', text: '3:4' },
      { key: 'C', text: '1:4' },
      { key: 'D', text: '1:2' },
    ],
    correctKey: 'D',
    explanation:
      'If the side of the square is $s$, the inscribed circle has radius $r = s/2$ and the circumscribed circle has radius $R = s\\sqrt{2}/2$. The area ratio is $r^2 : R^2 = \\frac{s^2}{4} : \\frac{2s^2}{4} = 1:2$.',
    page: 'p. 1',
  },
  {
    num: 3,
    subject: 'Mathematics',
    topic: "Euclid's Geometry",
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt:
      "The statements which are 'obvious universal truths' are called .......... and ..........",
    options: [
      { key: 'A', text: 'Theorem, postulates' },
      { key: 'B', text: 'Theorem, axioms' },
      { key: 'C', text: 'Postulate, axioms' },
      { key: 'D', text: 'Theorem, not defined terms' },
    ],
    correctKey: 'C',
    explanation:
      'In Euclidean geometry, axioms and postulates are basic assumptions accepted as obvious universal truths without proof.',
    page: 'p. 1',
  },
  {
    num: 4,
    subject: 'Mathematics',
    topic: 'Statistics (Mean)',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt:
      "The mean of 40 items is 35 and if each item is multiplied by '$a$' then the new mean will be:",
    options: [
      { key: 'A', text: '35 a' },
      { key: 'B', text: '35 + a' },
      { key: 'C', text: '40' },
      { key: 'D', text: '40 + a' },
    ],
    correctKey: 'A',
    explanation:
      'When every observation is multiplied by a constant $a$, the arithmetic mean is also multiplied by $a$: new mean $= 35a$.',
    page: 'p. 1',
  },
  {
    num: 5,
    subject: 'Mathematics',
    topic: 'Quadrilaterals & Parallelograms',
    questionType: 'diagram_based',
    difficulty: 'medium',
    prompt:
      'ABCD is a parallelogram, E is the mid-point of AB and CE bisects angle BCD. The value of $\\angle DEC$ is:',
    imageUrl: '/assets/dav-sample/d1-q5-parallelogram.png',
    diagramCaption: 'Parallelogram ABCD with midpoint E on AB and angle bisector CE.',
    options: [
      { key: 'A', text: '$60^\\circ$' },
      { key: 'B', text: '$90^\\circ$' },
      { key: 'C', text: '$100^\\circ$' },
      { key: 'D', text: '$120^\\circ$' },
    ],
    correctKey: 'B',
    explanation:
      'Since $DC \\parallel AB$ and $CE$ bisects $\\angle C$, $\\angle BCE = \\angle DCE = \\angle CEB$, so $BC = BE = AE = AD$. Thus $\\triangle DAE$ is isosceles with $AD = AE$, so DE bisects $\\angle D$. Because $\\angle D + \\angle C = 180^\\circ$, $\\angle EDC + \\angle ECD = 90^\\circ$, giving $\\angle DEC = 90^\\circ$.',
    page: 'p. 1',
  },
  {
    num: 6,
    subject: 'Mathematics',
    topic: 'Surface Areas & Volumes',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt:
      'The dimensions of a cuboidal container are $12\\text{ cm} \\times 10\\text{ cm} \\times 8\\text{ cm}$. How many bottles of syrup can be poured into the container if each bottle contains $20\\text{ cm}^3$ of syrup?',
    options: [
      { key: 'A', text: '46' },
      { key: 'B', text: '54' },
      { key: 'C', text: '48' },
      { key: 'D', text: '58' },
    ],
    correctKey: 'C',
    explanation:
      'Volume of container $= 12 \\times 10 \\times 8 = 960\\text{ cm}^3$. Number of bottles $= 960 \\div 20 = 48$.',
    page: 'p. 1',
  },
  // Mental Ability (7–9)
  {
    num: 7,
    subject: 'Mental Ability',
    topic: 'Direction Sense',
    questionType: 'logical_reasoning',
    difficulty: 'medium',
    prompt:
      'Johnson left for his office in his car. He drove 15 km towards north and then 10 km towards west. He then turned to the south and covered 5 km. Further, he turned to the east and moved 8 km. Finally, he turned right and drove 10 km. How far and in which direction is he from his starting point?',
    options: [
      { key: 'A', text: '2 km west' },
      { key: 'B', text: '5 km east' },
      { key: 'C', text: '6 km south' },
      { key: 'D', text: '2 km east' },
    ],
    correctKey: 'A',
    explanation:
      'Net North–South displacement: $15 - 5 - 10 = 0\\text{ km}$. Net East–West displacement: $8 - 10 = -2\\text{ km}$ (2 km west).',
    page: 'p. 1',
  },
  {
    num: 8,
    subject: 'Mental Ability',
    topic: 'Coding-Decoding',
    questionType: 'logical_reasoning',
    difficulty: 'easy',
    prompt:
      "In a certain code language, '253' means 'books are old', '546' means 'man is old' and '378' means 'buy good books'. What stands for 'are' in that code?",
    options: [
      { key: 'A', text: '2' },
      { key: 'B', text: '4' },
      { key: 'C', text: '5' },
      { key: 'D', text: '6' },
    ],
    correctKey: 'A',
    explanation:
      "Comparing '253' and '546', common word 'old' = 5. Comparing '253' and '378', common word 'books' = 3. Therefore 'are' = 2.",
    page: 'p. 1',
  },
  {
    num: 9,
    subject: 'Mental Ability',
    topic: 'Mirror Images',
    questionType: 'diagram_based',
    difficulty: 'medium',
    prompt:
      'Choose the correct mirror image of the given figure (X) from amongst the four alternatives when the mirror is placed on the right side of figure X.',
    imageUrl: '/assets/dav-sample/d1-q9-x.png',
    diagramCaption: 'Figure (X) — mirror is placed to the right.',
    options: [
      { key: 'A', text: 'Figure A', imageUrl: '/assets/dav-sample/d1-q9-a.png' },
      { key: 'B', text: 'Figure B', imageUrl: '/assets/dav-sample/d1-q9-b.png' },
      { key: 'C', text: 'Figure C', imageUrl: '/assets/dav-sample/d1-q9-c.png' },
      { key: 'D', text: 'Figure D', imageUrl: '/assets/dav-sample/d1-q9-d.png' },
    ],
    correctKey: 'A',
    explanation:
      'Reflecting across a vertical mirror on the right swaps left and right while keeping top and bottom unchanged: open circle moves top-left, filled circle bottom-left, vertical arrow moves to the right side pointing upward, and shaded triangle/sector flip horizontally — matching Figure A.',
    page: 'p. 1–2',
  },
  // Physics (10–14)
  {
    num: 10,
    subject: 'Physics',
    topic: 'Motion Under Gravity',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt:
      'Two objects are thrown vertically upwards simultaneously with a velocity $U$ and $V$ respectively. Ratio of the maximum heights attained by the objects is:',
    options: [
      { key: 'A', text: '$U / V$' },
      { key: 'B', text: '$U^2 / V^2$' },
      { key: 'C', text: '$U \\times V$' },
      { key: 'D', text: '$U^2 \\times V^2$' },
    ],
    correctKey: 'B',
    explanation:
      'Maximum height $H = \\frac{u^2}{2g}$, so $H_1 / H_2 = U^2 / V^2$.',
    page: 'p. 2',
  },
  {
    num: 11,
    subject: 'Physics',
    topic: 'Force & Laws of Motion',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt:
      'The magnitude and direction of the net force acting on a stone of mass $0.2\\text{ kg}$ just after it is dropped from the window of a train having an acceleration of $2\\text{ m/s}^2$ is:',
    options: [
      { key: 'A', text: '0.4 m/s² in horizontal direction' },
      { key: 'B', text: '2.4 m/s² in vertically downward direction' },
      { key: 'C', text: '1.96 m/s² in vertically downward direction' },
      { key: 'D', text: '0.4 m/s² in vertically upward direction' },
    ],
    correctKey: 'C',
    explanation:
      'Once released, the stone loses contact with the accelerating train, so only gravity acts on it: $F = mg = 0.2 \\times 9.8 = 1.96\\text{ N}$ vertically downward. (Note: the original sample paper prints the unit as m/s² instead of N in the options.)',
    page: 'p. 2',
  },
  {
    num: 12,
    subject: 'Physics',
    topic: 'Gravitation',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt:
      'The gravitational force between two masses kept in air at a certain distance between them is $x\\text{ N}$. The gravitational force between the same two masses when kept under water at the same distance as in air is $y\\text{ N}$. Then:',
    options: [
      { key: 'A', text: '$x = y$' },
      { key: 'B', text: '$x < y$' },
      { key: 'C', text: '$x > y$' },
      { key: 'D', text: '$x \\leq y$' },
    ],
    correctKey: 'A',
    explanation:
      'The universal gravitational constant $G$ does not depend on the intervening medium, so $x = y$.',
    page: 'p. 2',
  },
  {
    num: 13,
    subject: 'Physics',
    topic: 'Work, Energy & Power',
    questionType: 'single_choice',
    difficulty: 'hard',
    prompt:
      'An old model car accelerates from $0$ to speed $v$ in a time interval of $t$. A newer model sports car accelerates from $0$ to $2v$ in the same time interval. Assuming the energy coming from the engine appears only as kinetic energy of the cars, choose the correct statement.',
    options: [
      { key: 'A', text: 'The power of the sports car is two times that of the older model.' },
      { key: 'B', text: 'The power of the sports car is four times that of the older model.' },
      { key: 'C', text: 'The power of the sports car is equal to that of the older model.' },
      { key: 'D', text: 'The power of the cars cannot be compared with the given data.' },
    ],
    correctKey: 'D',
    explanation:
      'Power $P = \\frac{\\frac{1}{2}mv^2}{t}$ depends on the mass $m$ of each car. Since the masses of the two cars are not given, their powers cannot be compared (official key: D).',
    page: 'p. 2',
  },
  {
    num: 14,
    subject: 'Physics',
    topic: 'Kinematics (Distance vs Position)',
    questionType: 'single_choice',
    difficulty: 'hard',
    prompt:
      'The position of a particle with respect to time is given by $x = (t - 2)^2$ where $x$ is in metres and $t$ is in seconds. The distance travelled by the particle in the first 4 seconds of its journey is:',
    options: [
      { key: 'A', text: '4 m' },
      { key: 'B', text: '12 m' },
      { key: 'C', text: '8 m' },
      { key: 'D', text: '16 m' },
    ],
    correctKey: 'C',
    explanation:
      'At $t=0$, $x=4\\text{ m}$; at $t=2$, $x=0\\text{ m}$ (direction reverses); at $t=4$, $x=4\\text{ m}$. Total distance travelled $= |0-4| + |4-0| = 4 + 4 = 8\\text{ m}$.',
    page: 'p. 2',
  },
  // Chemistry (15–19)
  {
    num: 15,
    subject: 'Chemistry',
    topic: 'Matter in Our Surroundings',
    questionType: 'diagram_based',
    difficulty: 'medium',
    prompt:
      'Observe the substances 1, 2 and 3 and pick out the incorrect statement from the following:',
    imageUrl: '/assets/dav-sample/d1-q15-substances.jpg',
    diagramCaption: 'Particle arrangement of Substance 1 (gas), Substance 2 (solid), and Substance 3 (liquid).',
    options: [
      { key: 'A', text: 'Diffusion is easier for Substances 1 and 3 as they are fluids.' },
      { key: 'B', text: 'Substance 2 transfers heat by conduction, while the other two by convection.' },
      { key: 'C', text: 'Increase in pressure or decrease in temperature will have least effect on substance 1.' },
      { key: 'D', text: 'Thermal energy for substance 1 > 3 > 2.' },
    ],
    correctKey: 'C',
    explanation:
      'Substance 1 represents a gas (widely spaced, fast-moving particles), so increasing pressure or decreasing temperature has the GREATEST effect on it, not the least.',
    page: 'p. 2–3',
  },
  {
    num: 16,
    subject: 'Chemistry',
    topic: 'Structure of the Atom (Isotopes)',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt:
      'Which of these statements about the isotopes of an element are incorrect?\ni. They have same number of electrons\nii. They have same chemical properties\niii. They have same number of neutrons\niv. They have same mass.',
    options: [
      { key: 'A', text: 'i and ii' },
      { key: 'B', text: 'ii and iii' },
      { key: 'C', text: 'iii and iv' },
      { key: 'D', text: 'i and iv' },
    ],
    correctKey: 'C',
    explanation:
      'Isotopes share the same atomic number (protons/electrons) and chemical properties, but differ in number of neutrons and therefore atomic mass.',
    page: 'p. 3',
  },
  {
    num: 17,
    subject: 'Chemistry',
    topic: 'Is Matter Around Us Pure?',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt:
      'X is a mixture of iron and sulphur powders. Y is the product got on heating iron and sulphur powders strongly. If we add dilute HCl to both, which will be the correct observation?',
    options: [
      { key: 'A', text: 'X gives rotten-egg smelling Sulphur dioxide gas and Y does not react.' },
      { key: 'B', text: 'X gives odourless hydrogen gas and Y gives rotten-egg smelling hydrogen sulphide gas.' },
      { key: 'C', text: 'X gives pungent hydrogen gas and Y gives rotten-egg smelling Sulphur dioxide gas.' },
      { key: 'D', text: 'X does not react and Y gives rotten-egg smelling hydrogen sulphide gas.' },
    ],
    correctKey: 'B',
    explanation:
      'In mixture X, iron reacts with dilute HCl to release odourless $\\text{H}_2$ gas. Heating produces compound FeS (Y), which reacts with dilute HCl to release rotten-egg smelling $\\text{H}_2\\text{S}$ gas.',
    page: 'p. 3',
  },
  {
    num: 18,
    subject: 'Chemistry',
    topic: "Dalton's Atomic Theory",
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt:
      "Read the postulates of Dalton's theory:\ni) All matter is made of very tiny particles called atoms, which participate in chemical reactions.\nii) Atoms are indivisible particles, which cannot be created or destroyed in a chemical reaction.\niii) Atoms of a given element are identical in mass and chemical properties.\niv) Atoms of different elements have different masses and chemical properties.\nv) Atoms combine in the ratio of small whole numbers to form compounds.\nvi) The relative number and kinds of atoms are constant in a given compound.\n\nThe statements which describe the 2 laws of chemical combination will be:",
    options: [
      { key: 'A', text: 'ii and v' },
      { key: 'B', text: 'i and vi' },
      { key: 'C', text: 'ii and v' },
      { key: 'D', text: 'v and vi' },
    ],
    correctKey: 'C',
    explanation:
      'Official answer key: C (postulates ii and v reflect conservation of mass and constant proportions as printed in the sample paper).',
    page: 'p. 3',
  },
  {
    num: 19,
    subject: 'Chemistry',
    topic: 'Atoms and Molecules (Atomic Mass)',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt:
      "Using Dalton's postulates (i–vi above), pick out the correct option which gives Dalton's statements that led scientists to introduce the concept of atomic mass and the choice of a standard reference for measuring atomic masses.",
    options: [
      { key: 'A', text: 'Statements i and ii, using the mass of one H- atom.' },
      { key: 'B', text: 'Statements ii and iii, using 1/12th the mass of one carbon-12 atom.' },
      { key: 'C', text: 'Statements iii and iv, using 1/12th the mass of one carbon-12 atom.' },
      { key: 'D', text: 'Statements iii and iv, using 1/16th the mass of one oxygen-16 atom.' },
    ],
    correctKey: 'C',
    explanation:
      'Statements iii and iv directly state that atoms of a given element have identical masses and different elements have different masses; IUPAC defines 1 amu as 1/12th the mass of one carbon-12 atom.',
    page: 'p. 3',
  },
  // Biology (20–24)
  {
    num: 20,
    subject: 'Biology',
    topic: 'The Fundamental Unit of Life',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt: 'Contractile vacuoles in Amoeba and Paramoecium help the organism:',
    options: [
      { key: 'A', text: 'to store defensive compounds' },
      { key: 'B', text: 'to store digestive enzymes' },
      { key: 'C', text: 'to maintain turgor pressure' },
      { key: 'D', text: 'in osmoregulation and excretion' },
    ],
    correctKey: 'D',
    explanation:
      'Contractile vacuoles expel excess water and soluble wastes, performing osmoregulation and excretion in freshwater protozoans.',
    page: 'p. 3',
  },
  {
    num: 21,
    subject: 'Biology',
    topic: 'Tissues (Animal Tissues)',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt:
      'Muscles that have faint striations and are long, cylindrical, branched, with a single nucleus towards the periphery are:',
    options: [
      { key: 'A', text: 'striated muscles' },
      { key: 'B', text: 'unstriated muscles' },
      { key: 'C', text: 'cardiac muscles' },
      { key: 'D', text: 'smooth muscles' },
    ],
    correctKey: 'C',
    explanation:
      'Cardiac muscle cells are cylindrical, branched, uninucleate, and faintly striated (heart muscles).',
    page: 'p. 3',
  },
  {
    num: 22,
    subject: 'Biology',
    topic: 'Photosynthesis',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: 'The major difference between bacterial photosynthesis and plant photosynthesis is that:',
    options: [
      { key: 'A', text: 'chlorophyll present in plant is absent in a prokaryote' },
      { key: 'B', text: 'light is necessary for photosynthesis in plants only' },
      { key: 'C', text: 'oxygen is a byproduct in plant photosynthesis only' },
      { key: 'D', text: 'photosystem seen in plant is absent in bacteria' },
    ],
    correctKey: 'C',
    explanation:
      'Green plants perform oxygenic photosynthesis releasing $\\text{O}_2$, whereas most photosynthetic bacteria (e.g., purple/green sulphur bacteria) perform anoxygenic photosynthesis.',
    page: 'p. 3',
  },
  {
    num: 23,
    subject: 'Biology',
    topic: 'Tissues (Connective Tissue)',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt: 'This is NOT a key characteristic of connective tissue:',
    options: [
      { key: 'A', text: 'Extracellular matrix' },
      { key: 'B', text: 'Small number of cells' },
      { key: 'C', text: 'Presence of protein fibers' },
      { key: 'D', text: 'Tightly packed cells' },
    ],
    correctKey: 'D',
    explanation:
      'Connective tissue cells are loosely spaced and embedded in an abundant intercellular matrix; tightly packed cells characterize epithelial tissue.',
    page: 'p. 3–4',
  },
  {
    num: 24,
    subject: 'Biology',
    topic: 'Nervous Tissue',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt:
      'Schwann cells are glial cells that insulate axons and speed up transmission of nerve impulse. These glial cells are found only in:',
    options: [
      { key: 'A', text: 'CNS' },
      { key: 'B', text: 'PNS' },
      { key: 'C', text: 'only in brain' },
      { key: 'D', text: 'ANS' },
    ],
    correctKey: 'B',
    explanation:
      'Schwann cells form the myelin sheath around axons in the Peripheral Nervous System (PNS); oligodendrocytes perform this role in the CNS.',
    page: 'p. 4',
  },
  // GK and Current Affairs (25–30)
  {
    num: 25,
    subject: 'GK and Current Affairs',
    topic: 'Environment & Urban Planning',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: 'What is the main objective of Urban River Management Plans (URMPs)?',
    options: [
      { key: 'A', text: 'Flood control' },
      { key: 'B', text: 'Tourism development' },
      { key: 'C', text: 'Integrating river health into city planning' },
      { key: 'D', text: 'Increasing research into safe dam construction' },
    ],
    correctKey: 'C',
    explanation: 'Official answer key: C — Integrating river health into city planning.',
    page: 'p. 4',
  },
  {
    num: 26,
    subject: 'GK and Current Affairs',
    topic: 'Indian History & Culture',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: 'What role did temples like Thennavanisvaram play in medieval Tamil society?',
    options: [
      { key: 'A', text: 'Only religious worship' },
      { key: 'B', text: 'Military defence' },
      { key: 'C', text: 'Economic and administrative hubs' },
      { key: 'D', text: 'Trade ports' },
    ],
    correctKey: 'C',
    explanation: 'Official answer key: C — Economic and administrative hubs.',
    page: 'p. 4',
  },
  {
    num: 27,
    subject: 'GK and Current Affairs',
    topic: 'Energy & Current Affairs',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: "Which renewable sources together produced 10% of India's electricity in 2024?",
    options: [
      { key: 'A', text: 'Solar and nuclear' },
      { key: 'B', text: 'Wind and hydro' },
      { key: 'C', text: 'Wind and solar' },
      { key: 'D', text: 'Hydro and biomass' },
    ],
    correctKey: 'C',
    explanation: 'Official answer key: C — Wind and solar.',
    page: 'p. 4',
  },
  {
    num: 28,
    subject: 'GK and Current Affairs',
    topic: 'Defence & Awards',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: 'Which award was prominently given during Operation Sindoor?',
    options: [
      { key: 'A', text: 'Ashoka Chakra' },
      { key: 'B', text: 'Kirti Chakra' },
      { key: 'C', text: 'Vir Chakra' },
      { key: 'D', text: 'Shaurya Medal' },
    ],
    correctKey: 'C',
    explanation: 'Official answer key: C — Vir Chakra.',
    page: 'p. 4',
  },
  {
    num: 29,
    subject: 'GK and Current Affairs',
    topic: 'Indian Polity',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt: 'Who appointed C. P. Radhakrishnan as Vice President?',
    options: [
      { key: 'A', text: 'Prime Minister' },
      { key: 'B', text: 'Parliament' },
      { key: 'C', text: 'Supreme Court' },
      { key: 'D', text: 'Electoral College' },
    ],
    correctKey: 'D',
    explanation: 'Official answer key: D — Electoral College.',
    page: 'p. 4',
  },
  {
    num: 30,
    subject: 'GK and Current Affairs',
    topic: 'Technology & Mobility',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: 'Which app aims to enable "One Nation, One Mobility" in Mumbai?',
    options: [
      { key: 'A', text: 'DigiYatra' },
      { key: 'B', text: 'MetroGo' },
      { key: 'C', text: 'Mumbai One' },
      { key: 'D', text: 'RailConnect' },
    ],
    correctKey: 'C',
    explanation: 'Official answer key: C — Mumbai One.',
    page: 'p. 4',
  },
];

const D2_QUESTIONS: SampleQuestion[] = [
  // Mathematics (1–6)
  {
    num: 1,
    subject: 'Mathematics',
    topic: 'Laws of Exponents',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt: 'The value of $(256)^{0.16} \\times (256)^{0.09}$ is:',
    options: [
      { key: 'A', text: '256.24' },
      { key: 'B', text: '64' },
      { key: 'C', text: '16' },
      { key: 'D', text: '4' },
    ],
    correctKey: 'D',
    explanation:
      '$(256)^{0.16+0.09} = (256)^{0.25} = (4^4)^{1/4} = 4$.',
    page: 'p. 1',
  },
  {
    num: 2,
    subject: 'Mathematics',
    topic: 'Number Systems (Divisibility)',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt: 'What is the remainder when $12345 \\times 54321$ is divided by 9?',
    options: [
      { key: 'A', text: '0' },
      { key: 'B', text: '1' },
      { key: 'C', text: '2' },
      { key: 'D', text: '3' },
    ],
    correctKey: 'A',
    explanation:
      'Digit sum of both numbers is $1+2+3+4+5 = 15 \\equiv 6 \\pmod 9$. Product $\\equiv 6 \\times 6 = 36 \\equiv 0 \\pmod 9$.',
    page: 'p. 1',
  },
  {
    num: 3,
    subject: 'Mathematics',
    topic: 'Exponents & Algebraic Identities',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt:
      'If $a + b + c = 0$, then $x^{a^2 b^{-1} c^{-1}} \\cdot x^{a^{-1} b^2 c^{-1}} \\cdot x^{a^{-1} b^{-1} c^2}$ is:',
    options: [
      { key: 'A', text: '$x^{a^2 b^2 c^2}$' },
      { key: 'B', text: '$x^{\\left(\\frac{1}{a^2 b^2 c^2}\\right)}$' },
      { key: 'C', text: '$x^{\\left(\\frac{1}{2}\\right)}$' },
      { key: 'D', text: '$x^3$' },
    ],
    correctKey: 'D',
    explanation:
      'Adding exponents gives $\\frac{a^2}{bc} + \\frac{b^2}{ca} + \\frac{c^2}{ab} = \\frac{a^3+b^3+c^3}{abc}$. When $a+b+c=0$, $a^3+b^3+c^3=3abc$, so the exponent equals $3$ and the value is $x^3$.',
    page: 'p. 1',
  },
  {
    num: 4,
    subject: 'Mathematics',
    topic: 'Speed, Distance & Time',
    questionType: 'diagram_based',
    difficulty: 'easy',
    prompt:
      'Dhruv plans on leaving his home in Delhi at 8:00 A.M. He will drive at an average speed of 40 km per hour and plans to arrive at his destination just before 12:00 P.M. If he makes no stops along the way, which of the four places is his destination?',
    imageUrl: '/assets/dav-sample/d2-q4-delhi-map.png',
    diagramCaption: 'Distances from Delhi to destinations w (160 km), x (120 km), y (130 km), and z (240 km).',
    options: [
      { key: 'A', text: 'w' },
      { key: 'B', text: 'x' },
      { key: 'C', text: 'y' },
      { key: 'D', text: 'z' },
    ],
    correctKey: 'A',
    explanation:
      'Official answer key: A (w). From 8:00 A.M. to 12:00 P.M. is 4 hours at 40 km/h, covering up to $4 \\times 40 = 160\\text{ km}$.',
    page: 'p. 1',
  },
  {
    num: 5,
    subject: 'Mathematics',
    topic: 'Polynomials (Factorization)',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: 'The polynomial $11a^2 - 12\\sqrt{2}\\,a + 2$ on factorization gives:',
    options: [
      { key: 'A', text: '$(11a + \\sqrt{2})(a - \\sqrt{2})$' },
      { key: 'B', text: '$(a - \\sqrt{2})(11a - \\sqrt{2})$' },
      { key: 'C', text: '$(a + 11)(a + \\sqrt{2})$' },
      { key: 'D', text: '$(11a - \\sqrt{2})(a + \\sqrt{2})$' },
    ],
    correctKey: 'B',
    explanation:
      'Expanding $(a - \\sqrt{2})(11a - \\sqrt{2}) = 11a^2 - a\\sqrt{2} - 11a\\sqrt{2} + 2 = 11a^2 - 12\\sqrt{2}\\,a + 2$.',
    page: 'p. 1',
  },
  {
    num: 6,
    subject: 'Mathematics',
    topic: 'Quadrilaterals & Parallelograms',
    questionType: 'diagram_based',
    difficulty: 'medium',
    prompt:
      'ABCD and AEFG are parallelograms, and $\\angle AGF = 3\\angle GAE$. Then $x + y + z$ is:',
    imageUrl: '/assets/dav-sample/d2-q6-parallelograms.jpg',
    diagramCaption: 'Nested parallelograms ABCD and AEFG with angles x, y, and z.',
    options: [
      { key: 'A', text: '$135^\\circ$' },
      { key: 'B', text: '$90^\\circ$' },
      { key: 'C', text: '$100^\\circ$' },
      { key: 'D', text: '$120^\\circ$' },
    ],
    correctKey: 'A',
    explanation:
      'In parallelogram AEFG, adjacent angles $\\angle GAE + \\angle AGF = 180^\\circ \\implies 4x = 180^\\circ \\implies x = 45^\\circ$. Opposite angles of parallelograms are equal, so $y = x = 45^\\circ$ and $z = x = 45^\\circ$. Thus $x + y + z = 135^\\circ$.',
    page: 'p. 1',
  },
  // Mental Ability (7–9)
  {
    num: 7,
    subject: 'Mental Ability',
    topic: 'Number Series',
    questionType: 'logical_reasoning',
    difficulty: 'medium',
    prompt: 'Find out the wrong number from the given series: 5, 27, 61, 122, 213, 340, 509',
    options: [
      { key: 'A', text: '27' },
      { key: 'B', text: '61' },
      { key: 'C', text: '122' },
      { key: 'D', text: '509' },
    ],
    correctKey: 'A',
    explanation:
      'The pattern is $n^3 - 3$ for $n = 2, 3, 4, 5, 6, 7, 8$: $5, 24, 61, 122, 213, 340, 509$. Hence 27 is the wrong number (should be 24).',
    page: 'p. 1',
  },
  {
    num: 8,
    subject: 'Mental Ability',
    topic: 'Cubes & Unfolded Dice',
    questionType: 'diagram_based',
    difficulty: 'hard',
    prompt:
      'In the question given below, an unfolded dice is given. Four answer choices are given in the form of complete dices. Select the correct answer choice which is formed by folding the unfolded dice:',
    imageUrl: '/assets/dav-sample/d2-q8-unfolded.png',
    diagramCaption: 'Unfolded dice net showing dot, plus (+), blank faces, diamond, and shaded half-square.',
    options: [
      { key: 'A', text: 'Dice A', imageUrl: '/assets/dav-sample/d2-q8-a.png' },
      { key: 'B', text: 'Dice B', imageUrl: '/assets/dav-sample/d2-q8-b.png' },
      { key: 'C', text: 'Dice C', imageUrl: '/assets/dav-sample/d2-q8-c.png' },
      { key: 'D', text: 'Dice D', imageUrl: '/assets/dav-sample/d2-q8-d.png' },
    ],
    correctKey: 'B',
    explanation:
      'Folding the net puts the dot opposite one blank face, the plus (+) opposite the other blank face, and the diamond opposite the diagonally shaded half-square. Checking adjacency and diagonal orientation confirms Dice B.',
    page: 'p. 1–2',
  },
  {
    num: 9,
    subject: 'Mental Ability',
    topic: 'Number Properties (Units Digit)',
    questionType: 'logical_reasoning',
    difficulty: 'easy',
    prompt: 'Ones digit of the number $22^{23}$ is:',
    options: [
      { key: 'A', text: '4' },
      { key: 'B', text: '6' },
      { key: 'C', text: '8' },
      { key: 'D', text: '2' },
    ],
    correctKey: 'C',
    explanation:
      'The units digit of powers of 2 cycles every 4: $2, 4, 8, 6$. Since $23 = 4(5) + 3$, the units digit matches $2^3 = 8$.',
    page: 'p. 2',
  },
  // Physics (10–14)
  {
    num: 10,
    subject: 'Physics',
    topic: 'Velocity–Time Graphs',
    questionType: 'diagram_based',
    difficulty: 'medium',
    prompt:
      'The velocity–time graph for the motion of an object is shown below. The displacement of the object from time $t = 0$ to $t = 6\\text{ s}$ is:',
    imageUrl: '/assets/dav-sample/d2-q10-vt-graph.png',
    diagramCaption: 'Velocity–time graph from t = 0 s to t = 6 s.',
    options: [
      { key: 'A', text: '8 m' },
      { key: 'B', text: '16 m' },
      { key: 'C', text: '20 m' },
      { key: 'D', text: '4 m' },
    ],
    correctKey: 'A',
    explanation:
      'Signed area under the $v$–$t$ curve: $(4 \\times 2) + (-2 \\times 2) + (2 \\times 2) = 8 - 4 + 4 = 8\\text{ m}$.',
    page: 'p. 2',
  },
  {
    num: 11,
    subject: 'Physics',
    topic: 'Equations of Motion',
    questionType: 'single_choice',
    difficulty: 'hard',
    prompt:
      'Two objects moving along the same straight line are leaving point A with acceleration $a$ and $2a$ and initial velocity $2u$ and $u$ at $t = 0$. The distance moved by the objects with respect to point A, when one object initially behind the other overtakes the other, is:',
    options: [
      { key: 'A', text: '$6u^2/a$' },
      { key: 'B', text: '$2u^2/a$' },
      { key: 'C', text: '$4u^2/a$' },
      { key: 'D', text: '$8u^2/a$' },
    ],
    correctKey: 'A',
    explanation:
      'Setting distances equal: $2ut + \\frac{1}{2}at^2 = ut + \\frac{1}{2}(2a)t^2 \\implies ut = \\frac{1}{2}at^2 \\implies t = \\frac{2u}{a}$. Substituting back gives $s = 2u\\left(\\frac{2u}{a}\\right) + \\frac{1}{2}a\\left(\\frac{4u^2}{a^2}\\right) = \\frac{6u^2}{a}$.',
    page: 'p. 2',
  },
  {
    num: 12,
    subject: 'Physics',
    topic: 'Conservation of Momentum',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt:
      'A man weighing $60\\text{ kg}$ runs along the rails with a velocity of $18\\text{ km/h}$ and jumps into a car of mass $1\\text{ quintal}$ ($100\\text{ kg}$) standing on the rails. The velocity with which the car will start traveling along the rails is:',
    options: [
      { key: 'A', text: '2.5 m/s' },
      { key: 'B', text: '1.88 m/s' },
      { key: 'C', text: '5 m/s' },
      { key: 'D', text: '3.6 m/s' },
    ],
    correctKey: 'B',
    explanation:
      'Convert $18\\text{ km/h} = 5\\text{ m/s}$. By conservation of momentum: $60 \\times 5 = (60 + 100)v \\implies v = \\frac{300}{160} = 1.875 \\approx 1.88\\text{ m/s}$.',
    page: 'p. 2',
  },
  {
    num: 13,
    subject: 'Physics',
    topic: 'Gravitation & Buoyancy',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt:
      'A body when floats in water, $1/3^{\\text{rd}}$ of its volume remains outside the water surface. When it floats in another liquid, $3/4^{\\text{th}}$ of it remains outside the liquid. Then the density of the liquid is:',
    options: [
      { key: 'A', text: '9/4 g/cc' },
      { key: 'B', text: '8/5 g/cc' },
      { key: 'C', text: '8/3 g/cc' },
      { key: 'D', text: '4 g/cc' },
    ],
    correctKey: 'C',
    explanation:
      'In water, $2/3$ is submerged so $\\rho_{\\text{body}} = \\frac{2}{3}\\text{ g/cc}$. In the liquid, $1/4$ is submerged so $\\frac{1}{4}\\rho_L = \\frac{2}{3} \\implies \\rho_L = \\frac{8}{3}\\text{ g/cc}$.',
    page: 'p. 2',
  },
  {
    num: 14,
    subject: 'Physics',
    topic: 'Work, Energy & Conservation',
    questionType: 'diagram_based',
    difficulty: 'hard',
    prompt:
      'A curved surface is shown in the figure. The portion BCD is free of friction. There are three identical spheres with same mass and radii which are released from rest one by one from A. With surface AB, ball 1 has large friction and can roll without slipping, while ball 2 has a small friction and ball 3 has negligible friction. For which of the balls is total mechanical energy conserved?',
    imageUrl: '/assets/dav-sample/d2-q14-curved-track.png',
    diagramCaption: 'Curved track ABCD with ball released at A.',
    options: [
      { key: 'A', text: 'ball 1 only' },
      { key: 'B', text: 'ball 1 and 3' },
      { key: 'C', text: 'ball 2 and 3' },
      { key: 'D', text: 'ball 3 only' },
    ],
    correctKey: 'B',
    explanation:
      'In pure rolling without slipping (ball 1), the contact point has zero instantaneous velocity so static friction does no work. With negligible friction (ball 3), no dissipative work occurs. Ball 2 slips with kinetic friction, losing mechanical energy to heat.',
    page: 'p. 2',
  },
  // Chemistry (15–19)
  {
    num: 15,
    subject: 'Chemistry',
    topic: 'Atoms & Molecules (Mass Ratio)',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt: 'The atomic mass ratio of Sulphur : Oxygen in Sulphur dioxide will be:',
    options: [
      { key: 'A', text: '1:2' },
      { key: 'B', text: '1:1' },
      { key: 'C', text: '2:1' },
      { key: 'D', text: 'no fixed ratio' },
    ],
    correctKey: 'B',
    explanation:
      'In $\\text{SO}_2$, mass of S $= 32\\text{ u}$ and mass of 2 O atoms $= 2 \\times 16 = 32\\text{ u}$. Ratio $= 32 : 32 = 1 : 1$.',
    page: 'p. 2',
  },
  {
    num: 16,
    subject: 'Chemistry',
    topic: 'Chemical Formulae',
    questionType: 'data_interpretation',
    difficulty: 'medium',
    prompt:
      'Students M, N, O, and P wrote chemical formulae for four compounds:\n- Student M: Aluminium oxide = $\\text{AlO}_3$, Calcium sulphate = $\\text{CaS}$, Ammonium carbonate = $(\\text{NH}_3)_2\\text{CO}_3$, Sodium phosphate = $\\text{Na}_3\\text{PO}_4$\n- Student N: Aluminium oxide = $\\text{Al}_2\\text{O}_3$, Calcium sulphate = $\\text{CaSO}_3$, Ammonium carbonate = $(\\text{NH}_4)_2\\text{CO}_2$, Sodium phosphate = $\\text{Na}_3\\text{PO}_3$\n- Student O: Aluminium oxide = $\\text{Al}_3\\text{O}_2$, Calcium sulphate = $\\text{CaSO}_4$, Ammonium carbonate = $(\\text{NH}_4)\\text{HCO}_3$, Sodium phosphate = $\\text{NaPO}_4$\n- Student P: Aluminium oxide = $\\text{Al}_2\\text{O}_3$, Calcium sulphate = $\\text{CaSO}_4$, Ammonium carbonate = $(\\text{NH}_4)_2\\text{CO}_3$, Sodium phosphate = $\\text{Na}_3\\text{PO}_4$\n\nIdentify the student who has got them all correct.',
    options: [
      { key: 'A', text: 'Student M' },
      { key: 'B', text: 'Student N' },
      { key: 'C', text: 'Student P' },
      { key: 'D', text: 'Student O' },
    ],
    correctKey: 'C',
    explanation:
      'Student P correctly applies valency criss-cross rules to all four compounds: $\\text{Al}_2\\text{O}_3$, $\\text{CaSO}_4$, $(\\text{NH}_4)_2\\text{CO}_3$, and $\\text{Na}_3\\text{PO}_4$.',
    page: 'p. 3',
  },
  {
    num: 17,
    subject: 'Chemistry',
    topic: 'Law of Constant Proportions',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt:
      'Hydrogen and oxygen combine in the ratio of $1:8$ by mass to form water. What mass of oxygen gas would be required to react completely with $6\\text{ g}$ of hydrogen gas?',
    options: [
      { key: 'A', text: '6g' },
      { key: 'B', text: '6/8g' },
      { key: 'C', text: '24g' },
      { key: 'D', text: '48g' },
    ],
    correctKey: 'D',
    explanation:
      'By constant proportion ($1:8$), $6\\text{ g}$ of hydrogen requires $6 \\times 8 = 48\\text{ g}$ of oxygen gas.',
    page: 'p. 3',
  },
  {
    num: 18,
    subject: 'Chemistry',
    topic: 'Matter & Diffusion',
    questionType: 'assertion_reason',
    difficulty: 'medium',
    prompt:
      'Assertion (A): Diffusion of particles increases on heating.\nReason (R): Intermixing of particles of two different types of matter on their own is called diffusion.\n\nSelect the most appropriate answer:',
    options: [
      { key: 'A', text: 'Both A and R are true and R is the correct explanation of A.' },
      { key: 'B', text: 'Both A and R are true but R is not the correct explanation of A.' },
      { key: 'C', text: 'A is true but R is false.' },
      { key: 'D', text: 'A is false but R is true.' },
    ],
    correctKey: 'B',
    explanation:
      'Both statements are true, but R only defines diffusion; diffusion speeds up on heating because higher temperature increases kinetic energy of particles.',
    page: 'p. 3',
  },
  {
    num: 19,
    subject: 'Chemistry',
    topic: 'Elements vs Compounds',
    questionType: 'assertion_reason',
    difficulty: 'easy',
    prompt:
      'Assertion (A): Ozone is an element and not a compound.\nReason (R): It contains only one type of element (O).\n\nSelect the most appropriate answer:',
    options: [
      { key: 'A', text: 'Both A and R are true and R is the correct explanation of A.' },
      { key: 'B', text: 'Both A and R are true but R is not the correct explanation of A.' },
      { key: 'C', text: 'A is true but R is false.' },
      { key: 'D', text: 'A is false but R is true.' },
    ],
    correctKey: 'A',
    explanation:
      'Ozone ($\\text{O}_3$) is made solely of oxygen atoms, making it an allotrope/element rather than a compound.',
    page: 'p. 3',
  },
  // Biology (20–24)
  {
    num: 20,
    subject: 'Biology',
    topic: 'Tissues (Plant Tissues)',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt:
      'Creepers are generally non-woody plants with herbaceous soft stems with a lot of flexibility, allowing the stem to bend and twist around the support without bursting. This flexibility and softness is majorly due to abundance of:',
    options: [
      { key: 'A', text: 'Parenchyma tissue' },
      { key: 'B', text: 'Collenchyma tissue' },
      { key: 'C', text: 'Collenchyma and Parenchyma tissue' },
      { key: 'D', text: 'Epidermal tissue' },
    ],
    correctKey: 'C',
    explanation:
      'Collenchyma gives mechanical flexibility without breaking, while parenchyma forms soft packing ground tissue in herbaceous stems.',
    page: 'p. 3',
  },
  {
    num: 21,
    subject: 'Biology',
    topic: 'Cell Theory',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt:
      'The cell theory that states that "All plants and animals are composed of cells and the cell is the basic unit of life" was proposed by:',
    options: [
      { key: 'A', text: 'Robert Hooke' },
      { key: 'B', text: 'Robert Brown' },
      { key: 'C', text: 'Purkinje' },
      { key: 'D', text: 'Schleiden & Schwann' },
    ],
    correctKey: 'D',
    explanation:
      'Matthias Schleiden (1838) and Theodor Schwann (1839) formulated the classical cell theory.',
    page: 'p. 3',
  },
  {
    num: 22,
    subject: 'Biology',
    topic: 'Complex Plant Tissues',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt:
      'Xylem and Phloem both are complex conducting tissues, but Xylem cells are functionally dead at maturity while Phloem cells are alive and the key reason for this difference is:',
    options: [
      { key: 'A', text: 'Xylem flow is passive, whereas Phloem flow is active' },
      { key: 'B', text: 'Water transport needs more space, compared to food transport' },
      { key: 'C', text: 'Water transport is uphill movement, whereas food transport is in both directions' },
      { key: 'D', text: 'Water flow is continuous whereas food flow is only during specific period' },
    ],
    correctKey: 'A',
    explanation:
      'Transpirational pull in xylem is passive (hollow dead tubes suffice), whereas phloem translocation requires active energy (ATP) supplied by living companion cells.',
    page: 'p. 3',
  },
  {
    num: 23,
    subject: 'Biology',
    topic: 'Cell Organelles',
    questionType: 'match_following',
    difficulty: 'medium',
    prompt:
      'Match the cell organelles (1–5) shown below with their unique roles:\na) starch, oil and protein storage\nb) enzyme storage\nc) make complex sugars from simple ones\nd) amino acid and protein storage\ne) to generate energy currencies',
    imageUrl: '/assets/dav-sample/d2-q23-organelles.png',
    diagramCaption: '1: Golgi apparatus, 2: Lysosome, 3: Mitochondrion, 4: Chloroplast/plastid, 5: Plant cell vacuole.',
    options: [
      { key: 'A', text: '1-c, 2-b, 3-e, 4-d, 5-a' },
      { key: 'B', text: '1-c, 2-b, 3-e, 4-a, 5-d' },
      { key: 'C', text: '1-d, 2-b, 3-e, 4-a, 5-c' },
      { key: 'D', text: '1-b, 2-c, 3-e, 4-a, 5-d' },
    ],
    correctKey: 'B',
    explanation:
      '1 (Golgi apparatus) → c (complex sugars from simple ones); 2 (Lysosome) → b (enzyme storage); 3 (Mitochondrion) → e (energy currencies / ATP); 4 (Plastid/Chloroplast) → a (starch, oil and protein storage); 5 (Vacuole) → d (amino acid and protein storage).',
    page: 'p. 3–4',
  },
  {
    num: 24,
    subject: 'Biology',
    topic: 'Improvement in Food Resources',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt:
      'Weeds are unwanted plants in the cultivated field which compete for food, space and light, reducing the growth of crops. All methods given below are different forms of weed control in crop protection management EXCEPT:',
    options: [
      { key: 'A', text: 'Proper seed bed preparation' },
      { key: 'B', text: 'Timely sowing of crops' },
      { key: 'C', text: 'Deep ploughing of the field in summer' },
      { key: 'D', text: 'Use of vermicompost' },
    ],
    correctKey: 'D',
    explanation:
      'Vermicompost is an organic manure used to enrich soil fertility, not a preventive weed-control method.',
    page: 'p. 4',
  },
  // GK and Current Affairs (25–30)
  {
    num: 25,
    subject: 'GK and Current Affairs',
    topic: 'Science & Technology',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: "Who inaugurated India's first 3-nanometer semiconductor design hubs?",
    options: [
      { key: 'A', text: 'Narendra Modi' },
      { key: 'B', text: 'Ashwini Vaishnaw' },
      { key: 'C', text: 'Piyush Goyal' },
      { key: 'D', text: 'Nirmala Sitharaman' },
    ],
    correctKey: 'B',
    explanation: 'Official answer key: B — Ashwini Vaishnaw.',
    page: 'p. 4',
  },
  {
    num: 26,
    subject: 'GK and Current Affairs',
    topic: 'National Institutions',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: "Which Indian city will host IICA's first regional campus in the northeast?",
    options: [
      { key: 'A', text: 'Guwahati' },
      { key: 'B', text: 'Aizawl' },
      { key: 'C', text: 'Shillong' },
      { key: 'D', text: 'Agartala' },
    ],
    correctKey: 'C',
    explanation: 'Official answer key: C — Shillong.',
    page: 'p. 4',
  },
  {
    num: 27,
    subject: 'GK and Current Affairs',
    topic: 'Health & Science',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: "Why is CRIB considered the world's rarest blood group?",
    options: [
      { key: 'A', text: 'It is found only in children' },
      { key: 'B', text: 'It lacks all antigens' },
      { key: 'C', text: 'Only one person is known to have it' },
      { key: 'D', text: 'It changes over time' },
    ],
    correctKey: 'C',
    explanation: 'Official answer key: C — Only one person is known to have it.',
    page: 'p. 4',
  },
  {
    num: 28,
    subject: 'GK and Current Affairs',
    topic: 'Robotics & Innovation',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt: 'Why are robots allowed to fail in competitions like World Robot Games?',
    options: [
      { key: 'A', text: 'To reduce costs' },
      { key: 'B', text: 'To entertain audiences' },
      { key: 'C', text: 'To learn and improve designs' },
      { key: 'D', text: 'To test durability' },
    ],
    correctKey: 'C',
    explanation: 'Official answer key: C — To learn and improve designs.',
    page: 'p. 4',
  },
  {
    num: 29,
    subject: 'GK and Current Affairs',
    topic: 'Medicine & Health',
    questionType: 'single_choice',
    difficulty: 'easy',
    prompt: 'What is the main goal of integrative oncology?',
    options: [
      { key: 'A', text: 'Replace modern medicine' },
      { key: 'B', text: 'Use only Ayurveda' },
      { key: 'C', text: 'Combine modern and traditional treatments' },
      { key: 'D', text: 'Focus only on prevention' },
    ],
    correctKey: 'C',
    explanation: 'Official answer key: C — Combine modern and traditional treatments.',
    page: 'p. 4',
  },
  {
    num: 30,
    subject: 'GK and Current Affairs',
    topic: 'Transport & Infrastructure',
    questionType: 'single_choice',
    difficulty: 'medium',
    prompt: "Where was India's first electric truck battery swapping station inaugurated?",
    options: [
      { key: 'A', text: 'Mumbai' },
      { key: 'B', text: 'Pune' },
      { key: 'C', text: 'Sonipat' },
      { key: 'D', text: 'Jaipur' },
    ],
    correctKey: 'C',
    explanation: 'Official answer key: C — Sonipat.',
    page: 'p. 4',
  },
];

const SUBJECT_ORDER: SubjectName[] = [
  'Mathematics',
  'Mental Ability',
  'Physics',
  'Chemistry',
  'Biology',
  'GK and Current Affairs',
];

async function importPaper(config: {
  slug: string;
  title: string;
  editionLabel: string;
  description: string;
  questionsList: SampleQuestion[];
  subjectMap: Map<SubjectName, number>;
}) {
  const existingExam = await db
    .select({ id: exams.id })
    .from(exams)
    .where(eq(exams.slug, config.slug))
    .limit(1);

  if (existingExam.length > 0) {
    console.log(`Exam "${config.slug}" already imported (id=${existingExam[0].id}). Skipping duplicate insert.`);
    return;
  }

  const [createdExam] = await db
    .insert(exams)
    .values({
      title: config.title,
      slug: config.slug,
      description: config.description,
      academicLevel: 'school',
      grade: 9,
      category: 'dav_olympiad',
      examType: 'previous_paper',
      durationMinutes: 45,
      totalMarks: config.questionsList.length,
      totalQuestions: config.questionsList.length,
      defaultCorrectMarks: 1,
      defaultIncorrectMarks: 0,
      defaultUnattemptedMarks: 0,
      difficultyDistribution: { easy: 35, medium: 50, hard: 15 },
      resultReleaseMode: 'immediate',
      solutionsVisible: true,
      isPublished: true,
      isDailyChallenge: false,
      isCustomGenerated: false,
      sourceAttribution: `D.A.V. Schools, Chennai (Vedritam Group) — ${config.editionLabel}`,
      sourceYear: 2026,
      instructions:
        'Official Class IX DAV Olympiad Sample Paper (30 Multiple-Choice Questions, 1 mark each, no negative marking). Zero hints or explanations appear during the active examination.',
    })
    .returning();

  const sectionMap = new Map<SubjectName, number>();
  for (let i = 0; i < SUBJECT_ORDER.length; i++) {
    const subjName = SUBJECT_ORDER[i];
    const subjId = config.subjectMap.get(subjName);
    const [sec] = await db
      .insert(examSections)
      .values({
        examId: createdExam.id,
        name: subjName,
        subjectId: subjId ?? null,
        displayOrder: i + 1,
      })
      .returning();
    sectionMap.set(subjName, sec.id);
  }

  for (const q of config.questionsList) {
    const subjectId = config.subjectMap.get(q.subject);
    if (!subjectId) {
      throw new Error(`Missing subjectId for "${q.subject}"`);
    }

    const [createdQuestion] = await db
      .insert(questions)
      .values({
        grade: 9,
        category: 'dav_olympiad',
        subjectId,
        topic: q.topic,
        questionType: q.questionType,
        difficulty: q.difficulty,
        prompt: q.prompt,
        imageUrl: q.imageUrl ?? '',
        diagramCaption: q.diagramCaption ?? '',
        defaultCorrectMarks: 1,
        defaultIncorrectMarks: 0,
        defaultUnattemptedMarks: 0,
        sourceName: 'D.A.V. Schools, Chennai (Vedritam Group) — Sample Question Paper',
        sourceYear: 2026,
        sourceEdition: config.editionLabel,
        sourcePage: q.page,
        verificationStatus: 'verified',
        isDailyEligible: true,
      })
      .returning();

    for (let idx = 0; idx < q.options.length; idx++) {
      const opt = q.options[idx];
      await db.insert(questionOptions).values({
        questionId: createdQuestion.id,
        optionKey: opt.key,
        optionText: opt.text,
        imageUrl: opt.imageUrl ?? '',
        displayOrder: idx + 1,
      });
    }

    await db.insert(questionAnswerKeys).values({
      questionId: createdQuestion.id,
      correctOptionKeys: [q.correctKey],
      explanation: q.explanation,
    });

    await db.insert(examQuestions).values({
      examId: createdExam.id,
      sectionId: sectionMap.get(q.subject) ?? null,
      questionId: createdQuestion.id,
      questionOrder: q.num,
    });
  }

  console.log(
    `Imported "${config.title}" (examId=${createdExam.id}) with ${config.questionsList.length} verified questions, options, diagrams, and official answer keys.`
  );
}

async function main() {
  const subjRows = await db
    .select({ id: subjects.id, name: subjects.name })
    .from(subjects)
    .where(and(eq(subjects.category, 'dav_olympiad'), eq(subjects.grade, 9)));

  const subjectMap = new Map<SubjectName, number>();
  for (const r of subjRows) {
    subjectMap.set(r.name as SubjectName, r.id);
  }

  for (const name of SUBJECT_ORDER) {
    if (!subjectMap.has(name)) {
      throw new Error(`Required Grade 9 DAV Olympiad subject not found: ${name}`);
    }
  }

  await importPaper({
    slug: 'dav-olympiad-g9-sample-paper-d1',
    title: 'DAV Olympiad – Class IX Sample Paper 1 (D1)',
    editionLabel: 'Class IX Sample Paper (D1)',
    description:
      'Official D.A.V. Schools, Chennai (Vedritam Group) Sample Question Paper D1 for Class IX covering Mathematics, Mental Ability, Physics, Chemistry, Biology, and GK & Current Affairs.',
    questionsList: D1_QUESTIONS,
    subjectMap,
  });

  await importPaper({
    slug: 'dav-olympiad-g9-sample-paper-d2',
    title: 'DAV Olympiad – Class IX Sample Paper 2 (D2)',
    editionLabel: 'Class IX Sample Paper (D2)',
    description:
      'Official D.A.V. Schools, Chennai (Vedritam Group) Sample Question Paper D2 for Class IX covering Mathematics, Mental Ability, Physics, Chemistry, Biology, and GK & Current Affairs.',
    questionsList: D2_QUESTIONS,
    subjectMap,
  });

  process.exit(0);
}

main().catch((err) => {
  console.error('Import failed:', err);
  process.exit(1);
});
