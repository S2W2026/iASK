import {
  BookingStatus,
  CourseModule,
  DiscountType,
  LevelType,
  ResourceAccess,
  ResourceLevel,
  SessionType,
} from '../types';
import { DEFAULT_SERVICES } from './defaults';

export const SEED_PREFIX = 'sample-';

export interface SeedService {
  id: string;
  label: string;
  title: string;
  desc: string;
  duration: string;
  price: number;
  level: LevelType;
  type: SessionType;
}

export interface SeedCourse {
  id: string;
  title: string;
  description: string;
  level: LevelType;
  type: SessionType;
  price: number;
  totalDuration: string;
  enrolledCount: number;
  modules: CourseModule[];
}

export interface SeedDiscount {
  code: string;
  type: DiscountType;
  value: number;
  description: string;
  minAmount: number;
  startsAt: string | null;
  expiresAt: string | null;
  maxUses: number | null;
  maxUsesPerUser: number;
  usedCount: number;
  active: boolean;
}

export interface SeedResource {
  id: string;
  title: string;
  description: string;
  level: ResourceLevel;
  access: ResourceAccess;
  courseId?: string;
  tags: string[];
  fileName: string;
  downloadCount: number;
  pdfHeading: string;
  pdfLines: string[];
}

export interface SeedBooking {
  id: string;
  bookingRef: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  userSchool: string;
  level: LevelType;
  type: SessionType;
  dayOffset: number;
  time: string;
  items: Array<{ id: string; title: string; price: number; kind: 'service' | 'course' }>;
  subtotal: number;
  discountCode?: string;
  discountAmount?: number;
  total: number;
  transactionId: string;
  paymentNetwork: string;
  senderName: string;
  source: 'online' | 'walk-in';
  status: BookingStatus;
  rejectionReason?: string;
  reserveSlot?: boolean;
}

export function dateOffsetKampala(daysOffset: number): string {
  const dt = new Date(Date.now() + daysOffset * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Kampala',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt);
}

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Generates a small, standards-compliant PDF 1.4 document encoded as a base64 data URL.
 * Works natively in browser PDF preview iframes and PDF readers (~1.2 KB each).
 */
export function buildValidPdfDataUrl(
  title: string,
  subtitle: string,
  lines: string[],
): { dataUrl: string; byteSize: number } {
  const contentOps: string[] = [
    'BT',
    '/F2 17 Tf',
    '48 756 Td',
    `(${escapePdfText(title)}) Tj`,
    '0 -22 Td',
    '/F1 11 Tf',
    `(${escapePdfText(subtitle)}) Tj`,
    '0 -12 Td',
    'ET',
    '0.31 0.27 0.90 RG',
    '1.5 w',
    '48 712 m 547 712 l S',
    'BT',
    '/F1 11 Tf',
    '0 0 0 rg',
    '48 684 Td',
  ];

  for (const line of lines.slice(0, 26)) {
    const safe = escapePdfText(line.slice(0, 92));
    contentOps.push(`(${safe}) Tj`);
    contentOps.push('0 -20 Td');
  }

  contentOps.push('0 -14 Td');
  contentOps.push('/F1 9 Tf');
  contentOps.push(`(${escapePdfText('iAsk ICT Consultation - UCE & UACE Revision Series')}) Tj`);
  contentOps.push('ET');

  const stream = contentOps.join('\n');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }

  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);
  return {
    dataUrl: `data:application/pdf;base64,${base64}`,
    byteSize: bytes.length,
  };
}

export const REALISTIC_SERVICES: SeedService[] = [
  ...DEFAULT_SERVICES,
  {
    id: 'uce-p3',
    level: 'UCE',
    type: 'practical',
    label: 'Item 3',
    title: 'Spreadsheets, Formulas & Charts Clinic',
    desc: 'Hands-on mastery of IF, VLOOKUP, SUMIF, conditional formatting, cell referencing, and print-ready chart presentation.',
    duration: '1.5 hrs',
    price: 25000,
  },
  {
    id: 'uace-p3',
    level: 'UACE',
    type: 'practical',
    label: 'Item 3',
    title: 'Web Design & HTML/CSS Practical Lab',
    desc: 'Build responsive multi-page school websites with semantic HTML5, CSS layouts, forms, tables, and local asset linking.',
    duration: '2 hrs',
    price: 35000,
  },
];

export const REALISTIC_COURSES: SeedCourse[] = [
  {
    id: `${SEED_PREFIX}course-uce-practical`,
    title: 'UCE ICT Practical Exam Mastery',
    description:
      'Complete hands-on preparation covering word processing, spreadsheets, databases, presentations, and desktop publishing aligned with UNEB marking guides.',
    level: 'UCE',
    type: 'practical',
    price: 85000,
    totalDuration: '6 weeks · 12 hrs',
    enrolledCount: 28,
    modules: [
      {
        title: 'Document Layout & Mail Merge',
        description: 'Styles, headers/footers, section breaks, tables, and automated mail merge letters.',
      },
      {
        title: 'Spreadsheets & Lookup Logic',
        description: 'Absolute references, IF nesting, VLOOKUP, SUMIF, COUNTIF, and exam-ready charts.',
      },
      {
        title: 'MS Access Tables, Queries & Reports',
        description: 'Field types, validation rules, relationships, parameter queries, forms, and reports.',
      },
      {
        title: 'Mock Practical Timed Drill',
        description: 'Full timed paper simulation with individualized examiner feedback and troubleshooting.',
      },
    ],
  },
  {
    id: `${SEED_PREFIX}course-uce-theory`,
    title: 'UCE ICT Theory & Paper 1 Revision',
    description:
      'Structured revision track simplifying computer architecture, software types, internet safety, communication systems, and emerging ICT trends.',
    level: 'UCE',
    type: 'theory',
    price: 65000,
    totalDuration: '4 weeks · 8 hrs',
    enrolledCount: 19,
    modules: [
      {
        title: 'Computer Systems & Hardware Architecture',
        description: 'CPU components, memory hierarchy, input/output selection, and binary storage units.',
      },
      {
        title: 'Operating Systems & Utility Software',
        description: 'System vs application software, file management, backups, and malware prevention.',
      },
      {
        title: 'Networks, Internet & Cyber Ethics',
        description: 'LAN/WAN topologies, browsers, cloud storage, privacy, and Uganda ICT policy basics.',
      },
      {
        title: 'Structured Past Paper Answering',
        description: 'How to earn full marks on scenario-based UNEB competency questions.',
      },
    ],
  },
  {
    id: `${SEED_PREFIX}course-uace-practical`,
    title: 'UACE Subsidiary ICT Practical Track',
    description:
      'Intensive A-Level practical workshop covering relational databases, dynamic web authoring, advanced spreadsheets, and presentation automation.',
    level: 'UACE',
    type: 'practical',
    price: 115000,
    totalDuration: '6 weeks · 14 hrs',
    enrolledCount: 24,
    modules: [
      {
        title: 'Relational Database & SQL Queries',
        description: 'Normalization, primary/foreign keys, calculated fields, crosstab queries, and reports.',
      },
      {
        title: 'Web Authoring with HTML5 & CSS3',
        description: 'Multi-page navigation, forms, embedded media, CSS grids, and publishing checks.',
      },
      {
        title: 'Advanced Spreadsheet Modelling',
        description: 'Nested logical formulas, data validation, goal seek, pivot summaries, and dashboards.',
      },
      {
        title: 'UNEB Paper 2/3 Mock Review',
        description: 'Worked marking schemes covering common file-saving and print-layout mistakes.',
      },
    ],
  },
  {
    id: `${SEED_PREFIX}course-uace-theory`,
    title: 'UACE Computer Studies & Theory Intensive',
    description:
      'Deep-dive theory mastery covering networking protocols, programming logic, algorithms, systems analysis, and data security for top A-Level grades.',
    level: 'UACE',
    type: 'theory',
    price: 95000,
    totalDuration: '5 weeks · 10 hrs',
    enrolledCount: 16,
    modules: [
      {
        title: 'Networking, IP Addressing & Protocols',
        description: 'OSI basics, TCP/IP, subnetting fundamentals, routers, switches, and firewalls.',
      },
      {
        title: 'Algorithms, Pseudocode & Data Structures',
        description: 'Trace tables, loops, arrays, sorting/searching logic, and dry-run techniques.',
      },
      {
        title: 'Systems Development Life Cycle (SDLC)',
        description: 'Feasibility studies, fact-finding methods, prototyping, testing, and changeover plans.',
      },
      {
        title: 'Security, Ethics & Emerging Tech',
        description: 'Encryption, backups, digital signatures, AI impacts, and exam essay frameworks.',
      },
    ],
  },
];

export const REALISTIC_DISCOUNTS: SeedDiscount[] = [
  {
    code: 'EARLYBIRD',
    type: 'percent',
    value: 15,
    description: '15% off early booking for UCE & UACE consultation tracks',
    minAmount: 25000,
    startsAt: null,
    expiresAt: dateOffsetKampala(90),
    maxUses: 50,
    maxUsesPerUser: 1,
    usedCount: 6,
    active: true,
  },
  {
    code: 'GROUP20',
    type: 'percent',
    value: 20,
    description: '20% discount for full course bundles above UGX 60,000',
    minAmount: 60000,
    startsAt: null,
    expiresAt: dateOffsetKampala(120),
    maxUses: 30,
    maxUsesPerUser: 2,
    usedCount: 4,
    active: true,
  },
  {
    code: 'EXAM10K',
    type: 'fixed',
    value: 10000,
    description: 'UGX 10,000 off any mock revision or practical clinic',
    minAmount: 30000,
    startsAt: null,
    expiresAt: dateOffsetKampala(45),
    maxUses: 40,
    maxUsesPerUser: 1,
    usedCount: 3,
    active: true,
  },
  {
    code: 'TERM1END',
    type: 'percent',
    value: 10,
    description: 'Expired Term 1 revision campaign',
    minAmount: 20000,
    startsAt: null,
    expiresAt: dateOffsetKampala(-14),
    maxUses: 20,
    maxUsesPerUser: 1,
    usedCount: 11,
    active: false,
  },
];

export const REALISTIC_RESOURCES: SeedResource[] = [
  {
    id: `${SEED_PREFIX}res-uce-formulas`,
    title: 'UCE Spreadsheet Formulas Cheat Sheet',
    description:
      'Quick-reference examples for SUM, AVERAGE, IF, COUNTIF, SUMIF, VLOOKUP, and chart labeling for O-Level practical exams.',
    level: 'UCE',
    access: 'public',
    tags: ['spreadsheets', 'excel', 'formulas', 'practical'],
    fileName: 'uce-spreadsheet-formulas-guide.pdf',
    downloadCount: 42,
    pdfHeading: 'UCE Spreadsheet Formulas Cheat Sheet',
    pdfLines: [
      '1. SUM & AVERAGE',
      '   =SUM(B2:B15)  Adds numeric cells in range B2 to B15.',
      '   =AVERAGE(B2:B15)  Calculates arithmetic mean of the range.',
      '',
      '2. Logical IF Decisions',
      '   =IF(C2>=50, "PASS", "FAIL")  Returns PASS or FAIL.',
      '   Nested: =IF(C2>=80,"D1",IF(C2>=70,"D2",IF(C2>=60,"C3","P8")))',
      '',
      '3. Conditional Counting & Summing',
      '   =COUNTIF(D2:D40, "PASS")  Counts cells matching criteria.',
      '   =SUMIF(A2:A40, "UCE", C2:C40)  Sums matching records.',
      '',
      '4. Absolute vs Relative Cell References',
      '   Use $ (e.g. $F$2) when locking a tax rate or grade boundary.',
      '   Press F4 in Excel/Calc to cycle lock modes quickly.',
      '',
      '5. Chart Presentation Checklist',
      '   - Descriptive chart title (e.g. "Term 2 ICT Mock Scores")',
      '   - Label both X-axis and Y-axis with units',
      '   - Include a clear legend when plotting multiple series',
      '   - Save inside your candidate folder before printing',
    ],
  },
  {
    id: `${SEED_PREFIX}res-general-exam-checklist`,
    title: 'UNEB ICT Lab Exam Day Checklist',
    description:
      'Free preparation checklist covering candidate folders, autosave habits, printing settings, and time allocation.',
    level: 'general',
    access: 'public',
    tags: ['uneb', 'checklist', 'exam-tips'],
    fileName: 'uneb-ict-exam-day-checklist.pdf',
    downloadCount: 67,
    pdfHeading: 'UNEB ICT Practical Exam Day Checklist',
    pdfLines: [
      'Before Starting the Paper:',
      '  - Create your personal folder using Index Number + Initials.',
      '  - Read every instruction carefully before typing.',
      '  - Check printer paper size (A4) and orientation first.',
      '',
      'During the Practical Session:',
      '  - Press Ctrl+S every 5 minutes to protect against power cuts.',
      '  - Keep all linked images and CSS files inside ONE folder.',
      '  - Verify formula views (Ctrl+`) when printing formula sheets.',
      '  - Double-check page breaks so tables never split awkwardly.',
      '',
      'Final 10 Minutes:',
      '  - Confirm every file is closed cleanly without temp locks.',
      '  - Match each printout to your question numbers and index ID.',
      '  - Store backup copy on the designated exam submission drive.',
    ],
  },
  {
    id: `${SEED_PREFIX}res-students-networking`,
    title: 'Student Guide: LAN Topologies & IP Basics',
    description:
      'Member-only concise notes explaining Star, Bus, Ring, and Mesh topologies, switches vs routers, and IPv4 addressing.',
    level: 'UACE',
    access: 'students',
    tags: ['networking', 'topology', 'ipv4', 'theory'],
    fileName: 'lan-topologies-and-ip-basics.pdf',
    downloadCount: 29,
    pdfHeading: 'LAN Topologies & IPv4 Addressing Notes',
    pdfLines: [
      'Common LAN Topologies:',
      '  - Star: Every device connects to a central switch (reliable).',
      '  - Bus: Single backbone cable (cheap, single point of failure).',
      '  - Ring: Data travels in a closed loop token path.',
      '  - Mesh: Multiple redundant links (high fault tolerance).',
      '',
      'Key Hardware Devices:',
      '  - Switch: Connects devices inside the same LAN using MAC.',
      '  - Router: Connects separate networks (e.g. LAN to Internet).',
      '  - Access Point: Extends Wi-Fi coverage for wireless clients.',
      '',
      'Private IPv4 Ranges:',
      '  - Class A: 10.0.0.0 - 10.255.255.255',
      '  - Class B: 172.16.0.0 - 172.31.255.255',
      '  - Class C: 192.168.0.0 - 192.168.255.255',
    ],
  },
  {
    id: `${SEED_PREFIX}res-paid-sql-pack`,
    title: 'Paid Pack: SQL Queries & Database Past Papers',
    description:
      'Unlocked automatically after any verified booking payment. Includes worked SELECT, JOIN, GROUP BY, and MS Access examples.',
    level: 'UACE',
    access: 'paid',
    tags: ['sql', 'database', 'access', 'paid'],
    fileName: 'sql-queries-and-database-pack.pdf',
    downloadCount: 18,
    pdfHeading: 'SQL Queries & MS Access Revision Pack',
    pdfLines: [
      'Core SQL Patterns:',
      '  SELECT fullName, score FROM Students WHERE score >= 70;',
      '  SELECT school, COUNT(*) AS total FROM Students GROUP BY school;',
      '  SELECT s.fullName, c.title FROM Students s',
      '    INNER JOIN Enrollments e ON s.id = e.studentId',
      '    INNER JOIN Courses c ON c.id = e.courseId;',
      '',
      'Validation Rules in MS Access:',
      '  - Age between 13 and 25:  Between 13 And 25',
      '  - Non-empty name:         Is Not Null',
      '  - Gender M or F only:     "M" Or "F"',
      '  - Fee positive amount:    > 0',
      '',
      'Referential Integrity Tip:',
      '  Always enforce referential integrity when linking Primary Keys',
      '  to Foreign Keys to eliminate orphan records.',
    ],
  },
  {
    id: `${SEED_PREFIX}res-course-uce-prac`,
    title: 'UCE Practical Mastery Workbook (Linked Pack)',
    description:
      'Exclusive course workbook unlocked when enrolled in UCE ICT Practical Exam Mastery.',
    level: 'UCE',
    access: 'course',
    courseId: `${SEED_PREFIX}course-uce-practical`,
    tags: ['uce', 'workbook', 'course-pack'],
    fileName: 'uce-practical-mastery-workbook.pdf',
    downloadCount: 14,
    pdfHeading: 'UCE ICT Practical Mastery Workbook',
    pdfLines: [
      'Module 1: Word Processing & Mail Merge Drill',
      '  Create a school fee reminder template with merge fields:',
      '  <<StudentName>>, <<Class>>, <<Balance>>, <<DueDate>>.',
      '',
      'Module 2: Spreadsheet Grading Sheet Drill',
      '  Build a 15-student mark sheet computing Total, Average,',
      '  Grade (nested IF), Rank, and a labeled Column Chart.',
      '',
      'Module 3: Database Report Drill',
      '  Design tblBooks and tblBorrowers with one-to-many relation,',
      '  build an Overdue parameter query, and print grouped report.',
    ],
  },
];

export const REALISTIC_BOOKINGS: SeedBooking[] = [
  {
    id: `${SEED_PREFIX}bk-001`,
    bookingRef: 'IA-8K2M1',
    userName: 'Namukasa Grace',
    userEmail: 'grace.namukasa@example.edu',
    userPhone: '0774128903',
    userSchool: 'Gayaza High School',
    level: 'UCE',
    type: 'practical',
    dayOffset: -18,
    time: '09:00',
    items: [
      {
        id: `${SEED_PREFIX}course-uce-practical`,
        title: 'UCE ICT Practical Exam Mastery',
        price: 85000,
        kind: 'course',
      },
    ],
    subtotal: 85000,
    discountCode: 'EARLYBIRD',
    discountAmount: 12750,
    total: 72250,
    transactionId: '24819204910',
    paymentNetwork: 'MTN MoMo',
    senderName: 'Grace Namukasa',
    source: 'online',
    status: 'completed',
  },
  {
    id: `${SEED_PREFIX}bk-002`,
    bookingRef: 'IA-9R4P2',
    userName: 'Okello Daniel',
    userEmail: 'daniel.okello@example.edu',
    userPhone: '0705882144',
    userSchool: "King's College Budo",
    level: 'UACE',
    type: 'practical',
    dayOffset: -12,
    time: '14:00',
    items: [
      {
        id: `${SEED_PREFIX}course-uace-practical`,
        title: 'UACE Subsidiary ICT Practical Track',
        price: 115000,
        kind: 'course',
      },
    ],
    subtotal: 115000,
    discountCode: 'GROUP20',
    discountAmount: 23000,
    total: 92000,
    transactionId: '88201944211',
    paymentNetwork: 'Airtel Money',
    senderName: 'Daniel Okello',
    source: 'online',
    status: 'completed',
  },
  {
    id: `${SEED_PREFIX}bk-003`,
    bookingRef: 'IA-3T7V5',
    userName: 'Kato Brian',
    userEmail: 'brian.kato@example.edu',
    userPhone: '0782319045',
    userSchool: "St. Mary's College Kisubi",
    level: 'UACE',
    type: 'theory',
    dayOffset: -7,
    time: '10:30',
    items: [
      {
        id: `${SEED_PREFIX}course-uace-theory`,
        title: 'UACE Computer Studies & Theory Intensive',
        price: 95000,
        kind: 'course',
      },
    ],
    subtotal: 95000,
    total: 95000,
    transactionId: '24899301127',
    paymentNetwork: 'MTN MoMo',
    senderName: 'Sarah Kato',
    source: 'online',
    status: 'confirmed',
  },
  {
    id: `${SEED_PREFIX}bk-004`,
    bookingRef: 'IA-5W1N8',
    userName: 'Auma Faith',
    userEmail: 'faith.auma@example.edu',
    userPhone: '0779541208',
    userSchool: 'Makerere College School',
    level: 'UCE',
    type: 'theory',
    dayOffset: -4,
    time: '15:30',
    items: [
      {
        id: 'uce-t1',
        title: 'Computer Fundamentals & Operations',
        price: 20000,
        kind: 'service',
      },
      {
        id: 'uce-t2',
        title: 'Programming Concepts & Logic',
        price: 25000,
        kind: 'service',
      },
    ],
    subtotal: 45000,
    discountCode: 'EXAM10K',
    discountAmount: 10000,
    total: 35000,
    transactionId: '24900412883',
    paymentNetwork: 'MTN MoMo',
    senderName: 'Faith Auma',
    source: 'online',
    status: 'confirmed',
  },
  {
    id: `${SEED_PREFIX}bk-005`,
    bookingRef: 'IA-2C6Q9',
    userName: 'Wasswa Joel',
    userEmail: 'joel.wasswa@example.edu',
    userPhone: '0701982340',
    userSchool: 'Mengo Senior School',
    level: 'UCE',
    type: 'practical',
    dayOffset: -2,
    time: '12:00',
    items: [
      {
        id: 'uce-p1',
        title: 'Computer Hardware Assembly & Troubleshooting',
        price: 25000,
        kind: 'service',
      },
    ],
    subtotal: 25000,
    total: 25000,
    transactionId: 'WALKIN-2026-041',
    paymentNetwork: 'Cash / Walk-in',
    senderName: 'Joel Wasswa',
    source: 'walk-in',
    status: 'completed',
  },
  {
    id: `${SEED_PREFIX}bk-006`,
    bookingRef: 'IA-7H8L3',
    userName: 'Nabirye Esther',
    userEmail: 'esther.nabirye@example.edu',
    userPhone: '0786410293',
    userSchool: "Trinity College Nabbingo",
    level: 'UCE',
    type: 'practical',
    dayOffset: 1,
    time: '09:00',
    items: [
      {
        id: 'uce-p2',
        title: 'Software Installation & Configuration',
        price: 25000,
        kind: 'service',
      },
      {
        id: 'uce-p3',
        title: 'Spreadsheets, Formulas & Charts Clinic',
        price: 25000,
        kind: 'service',
      },
    ],
    subtotal: 50000,
    discountCode: 'EARLYBIRD',
    discountAmount: 7500,
    total: 42500,
    transactionId: '24955810244',
    paymentNetwork: 'MTN MoMo',
    senderName: 'Esther Nabirye',
    source: 'online',
    status: 'confirmed',
    reserveSlot: true,
  },
  {
    id: `${SEED_PREFIX}bk-007`,
    bookingRef: 'IA-4B9D6',
    userName: 'Mugisha Isaac',
    userEmail: 'isaac.mugisha@example.edu',
    userPhone: '0752903417',
    userSchool: 'Ntare School',
    level: 'UACE',
    type: 'practical',
    dayOffset: 1,
    time: '14:00',
    items: [
      {
        id: 'uace-p2',
        title: 'Database Design & Implementation',
        price: 35000,
        kind: 'service',
      },
    ],
    subtotal: 35000,
    total: 35000,
    transactionId: '88310945012',
    paymentNetwork: 'Airtel Money',
    senderName: 'Peter Mugisha',
    source: 'online',
    status: 'pending',
    reserveSlot: true,
  },
  {
    id: `${SEED_PREFIX}bk-008`,
    bookingRef: 'IA-6F2X4',
    userName: 'Nanteza Claire',
    userEmail: 'claire.nanteza@example.edu',
    userPhone: '0772894510',
    userSchool: "St. Mary's Kitende",
    level: 'UCE',
    type: 'theory',
    dayOffset: 2,
    time: '10:30',
    items: [
      {
        id: `${SEED_PREFIX}course-uce-theory`,
        title: 'UCE ICT Theory & Paper 1 Revision',
        price: 65000,
        kind: 'course',
      },
    ],
    subtotal: 65000,
    total: 65000,
    transactionId: '24961209877',
    paymentNetwork: 'MTN MoMo',
    senderName: 'Claire Nanteza',
    source: 'online',
    status: 'pending',
    reserveSlot: true,
  },
  {
    id: `${SEED_PREFIX}bk-009`,
    bookingRef: 'IA-1J5Z7',
    userName: 'Ssemakula Samuel',
    userEmail: 'samuel.ssemakula@example.edu',
    userPhone: '0781450922',
    userSchool: 'Kibuli Secondary School',
    level: 'UACE',
    type: 'practical',
    dayOffset: 2,
    time: '15:30',
    items: [
      {
        id: 'uace-p1',
        title: 'Network Setup & Configuration',
        price: 35000,
        kind: 'service',
      },
    ],
    subtotal: 35000,
    total: 35000,
    transactionId: '24940011220',
    paymentNetwork: 'MTN MoMo',
    senderName: 'Samuel Ssemakula',
    source: 'online',
    status: 'rejected',
    rejectionReason: 'Transaction ID not found on statement — please resend receipt screenshot.',
  },
  {
    id: `${SEED_PREFIX}bk-010`,
    bookingRef: 'IA-9M3K8',
    userName: 'Akello Sharon',
    userEmail: 'sharon.akello@example.edu',
    userPhone: '0704318876',
    userSchool: 'Nabisunsa Girls School',
    level: 'UACE',
    type: 'practical',
    dayOffset: 3,
    time: '12:00',
    items: [
      {
        id: 'uace-p3',
        title: 'Web Design & HTML/CSS Practical Lab',
        price: 35000,
        kind: 'service',
      },
    ],
    subtotal: 35000,
    total: 35000,
    transactionId: '88329104455',
    paymentNetwork: 'Airtel Money',
    senderName: 'Sharon Akello',
    source: 'online',
    status: 'confirmed',
    reserveSlot: true,
  },
];
