import { DefaultServiceSeed, PlatformSettings } from '../types';

export const MAX_FILE_SIZE = 4 * 1024 * 1024; // 4 MB
export const PDF_CHUNK_SIZE = 550_000; // safe base64 chars under 1MB Firestore doc limit
export const BOOKING_TIME_SLOTS = ['09:00', '10:30', '12:00', '14:00', '15:30', '17:00'];
export const PAYMENT_NETWORKS = ['MTN MoMo', 'Airtel Money', 'Cash / Walk-in'];

export const DEFAULT_SETTINGS: PlatformSettings = {
  paymentNumbers: [
    { value: '0783061865', network: 'MTN MoMo' },
    { value: '0705041238', network: 'Airtel Money' },
  ],
  whatsapp: '+256 783 061 865',
  email: 'tteeronicholasjulius@gmail.com',
  businessName: 'iAsk ICT Consultation',
  defaultDuration: 90,
  autoConfirm: false,
};

export const DEFAULT_SERVICES: DefaultServiceSeed[] = [
  {
    id: 'uce-p1',
    level: 'UCE',
    type: 'practical',
    label: 'Item 1',
    title: 'Computer Hardware Assembly & Troubleshooting',
    desc: 'Hands-on session covering computer components identification, assembly, and common hardware troubleshooting techniques.',
    duration: '1.5 hrs',
    price: 25000,
  },
  {
    id: 'uce-p2',
    level: 'UCE',
    type: 'practical',
    label: 'Item 2',
    title: 'Software Installation & Configuration',
    desc: 'Practical session on operating system installation, software setup, driver configuration, and system optimization.',
    duration: '1.5 hrs',
    price: 25000,
  },
  {
    id: 'uce-t1',
    level: 'UCE',
    type: 'theory',
    label: 'Item 1',
    title: 'Computer Fundamentals & Operations',
    desc: 'Core concepts of computer systems, data representation, binary systems, and basic computer operations.',
    duration: '1 hr',
    price: 20000,
  },
  {
    id: 'uce-t2',
    level: 'UCE',
    type: 'theory',
    label: 'Item 2/3',
    title: 'Programming Concepts & Logic',
    desc: 'Introduction to programming logic, flowcharts, pseudocode, algorithms, and basic programming constructs.',
    duration: '1.5 hrs',
    price: 25000,
  },
  {
    id: 'uce-t4',
    level: 'UCE',
    type: 'theory',
    label: 'Item 4/5',
    title: 'Information Systems & Society',
    desc: 'Impact of ICT on society, information systems, internet usage, ethics, and data security fundamentals.',
    duration: '1 hr',
    price: 20000,
  },
  {
    id: 'uace-p1',
    level: 'UACE',
    type: 'practical',
    label: 'Item 1',
    title: 'Network Setup & Configuration',
    desc: 'Advanced practical session on LAN/WAN setup, IP addressing, subnetting, router and switch configuration.',
    duration: '2 hrs',
    price: 35000,
  },
  {
    id: 'uace-p2',
    level: 'UACE',
    type: 'practical',
    label: 'Item 2',
    title: 'Database Design & Implementation',
    desc: 'Hands-on database creation, table design, relationships, SQL queries, and data management using DBMS tools.',
    duration: '2 hrs',
    price: 35000,
  },
  {
    id: 'uace-t1',
    level: 'UACE',
    type: 'theory',
    label: 'Item 1',
    title: 'Advanced Programming & Algorithms',
    desc: 'In-depth study of programming paradigms, data structures, algorithm design, complexity analysis, and problem-solving.',
    duration: '2 hrs',
    price: 30000,
  },
  {
    id: 'uace-t2',
    level: 'UACE',
    type: 'theory',
    label: 'Item 2/3',
    title: 'Systems Analysis & Design',
    desc: 'System development lifecycle, requirements analysis, system design methodologies, testing, and implementation strategies.',
    duration: '1.5 hrs',
    price: 30000,
  },
];
