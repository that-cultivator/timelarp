import { subDays, subHours, subMinutes } from 'date-fns';
import type {
  AppNotification,
  Comment,
  Follow,
  Like,
  PersistedState,
  Post,
  RecordingMeta,
  SavedPost,
  StudySession,
  User,
} from '../types';
import { DEFAULT_PREFERENCES } from '../constants';
import { makeAvatarConfig } from './avatarConfig';

export const STATE_VERSION = 2;
export const DEMO_USER_ID = 'u_maya';

function mulberry32(seed: number) {
  let value = seed;
  return () => {
    value |= 0;
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TITLE_BANK: Record<string, string[]> = {
  'Computer Science': [
    'Building my portfolio from scratch',
    'Algorithms until my brain buffers',
    'Debugging the group project',
    'TypeScript fundamentals sprint',
    'Shipping the side project',
    'Data structures revision',
    'Reading React internals',
  ],
  Mathematics: [
    'Integration by parts (again)',
    'Problem set 4 — sequences',
    'Linear algebra revision',
    'Past paper: calculus',
    'Probability drills',
    'Matrices before midnight',
  ],
  Biology: [
    'Cell biology recap',
    'Anatomy flashcards',
    'Genetics problem set',
    'Lab report write-up',
    'Cell bio before the library opens',
    'Neuroscience reading',
  ],
  Chemistry: [
    'Organic mechanisms drill',
    'Equilibrium problem set',
    'Lab notes cleanup',
    'Organic chem, no shortcuts',
    'Spectroscopy flashcards',
  ],
  Literature: [
    'Woolf, marginalia, and a very large coffee',
    'Essay: unreliable narrators',
    'Close reading — Mrs Dalloway',
    'Poetry annotations',
    'Essay planning in the quiet hour',
  ],
  History: ['Cold War timeline', 'Source analysis essay', 'Revision: modern Europe', 'Post-war Britain notes'],
  Design: [
    'Type specimen sprint',
    'Portfolio case study',
    'Sketching layout systems',
    'Editorial grid experiments',
    'Brand refresh workshop',
  ],
  Art: ['Sketchbook reset', 'Life drawing studies', 'Colour theory sketchbook', 'Watercolour warm-ups'],
  Business: ['Marketing case notes', 'Finance problem set', 'Startup pitch outline', 'Microeconomics revision'],
  Psychology: [
    'Memory & cognition reading',
    'Research methods notes',
    'Developmental psych revision',
    'Classic studies flashcards',
  ],
  Languages: ['Spanish subjunctive drills', 'Kanji flashcards', 'Listening practice', 'French essay draft'],
  Physics: ['Mechanics past paper', 'Optics derivations', 'Quantum intro notes'],
  Other: ['Quiet hour catch-up', 'Getting things done', 'Weekly reset'],
};

const ACTIVITY_BANK: Record<string, string[]> = {
  'Computer Science': ['Coding', 'Project', 'Deep work', 'Problem sets'],
  Mathematics: ['Problem sets', 'Revision', 'Deep work', 'Exam prep'],
  Biology: ['Revision', 'Note-taking', 'Exam prep', 'Reading'],
  Chemistry: ['Revision', 'Problem sets', 'Lab work', 'Flashcards'],
  Literature: ['Reading', 'Essay writing', 'Note-taking', 'Deep work'],
  History: ['Revision', 'Essay writing', 'Reading', 'Note-taking'],
  Design: ['Project', 'Practice', 'Deep work', 'Project'],
  Art: ['Practice', 'Project', 'Deep work', 'Practice'],
  Business: ['Revision', 'Reading', 'Problem sets', 'Project'],
  Psychology: ['Reading', 'Revision', 'Note-taking', 'Flashcards'],
  Languages: ['Practice', 'Flashcards', 'Revision', 'Reading'],
  Physics: ['Problem sets', 'Revision', 'Deep work', 'Exam prep'],
  Other: ['Deep work', 'Project', 'Revision', 'Reading'],
};

export const MOCK_USERS: User[] = [
  {
    id: 'u_ava',
    username: 'avaokafor',
    displayName: 'Ava Okafor',
    email: 'ava@timelarp.demo',
    bio: 'Pre-med, library resident, annotating everything in three colours. If the library is open, I’m probably in it.',
    school: 'University of Manchester · Biomedical Science',
    avatar: '/avatars/ava.svg',
    interests: ['Biology', 'Med school prep', 'Library mornings', 'Netball'],
    createdAt: '2026-08-14T09:00:00.000Z',
    communityFollowers: 1840,
  },
  {
    id: 'u_leo',
    username: 'leopark',
    displayName: 'Leo Park',
    email: 'leo@timelarp.demo',
    bio: 'Building things for the web between lectures. If it compiles, it’s a good day.',
    school: 'KAIST · Computer Science',
    avatar: '/avatars/leo.svg',
    interests: ['TypeScript', 'Algorithms', 'Hackathons', 'Lo-fi'],
    createdAt: '2026-07-02T09:00:00.000Z',
    communityFollowers: 2360,
  },
  {
    id: 'u_noor',
    username: 'noorreads',
    displayName: 'Noor Haddad',
    email: 'noor@timelarp.demo',
    bio: 'English Lit finalist. Marginalia enthusiast. Always mid-essay, rarely without a paperback.',
    school: 'University of Edinburgh · English Literature',
    avatar: '/avatars/noor.svg',
    interests: ['Modernism', 'Poetry', 'Essay writing', 'Bookshops'],
    createdAt: '2026-06-21T09:00:00.000Z',
    communityFollowers: 980,
  },
  {
    id: 'u_ines',
    username: 'inescostas',
    displayName: 'Inês Costa',
    email: 'ines@timelarp.demo',
    bio: 'Maths, mostly. Asking “but why does it work?” until it finally does.',
    school: 'Universidade de Lisboa · Applied Mathematics',
    avatar: '/avatars/ines.svg',
    interests: ['Pure maths', 'Problem sets', 'Chess', 'Baking'],
    createdAt: '2026-05-30T09:00:00.000Z',
    communityFollowers: 1420,
  },
  {
    id: 'u_theo',
    username: 'theobuilds',
    displayName: 'Theo Bennett',
    email: 'theo@timelarp.demo',
    bio: 'Design student. Type nerd. Sketchbook always within reach, usually with three pencils in it.',
    school: 'UAL Central Saint Martins · Graphic Design',
    avatar: '/avatars/theo.svg',
    interests: ['Typography', 'Editorial design', 'Printmaking', 'Museums'],
    createdAt: '2026-07-19T09:00:00.000Z',
    communityFollowers: 760,
  },
  {
    id: 'u_sam',
    username: 'samrivera',
    displayName: 'Sam Rivera',
    email: 'sam@timelarp.demo',
    bio: 'Chem major documenting the slow descent into organic chemistry. Coffee helps.',
    school: 'UC San Diego · Chemistry',
    avatar: '/avatars/sam.svg',
    interests: ['Organic chem', 'Lab notebooks', 'Bouldering', 'Coffee'],
    createdAt: '2026-04-11T09:00:00.000Z',
    communityFollowers: 1120,
  },
  {
    id: 'u_hana',
    username: 'hanasato',
    displayName: 'Hana Sato',
    email: 'hana@timelarp.demo',
    bio: 'Econ by day, sketchbook by night. Trying to make studying feel a little less like a solo sport.',
    school: 'University of Toronto · Economics & Visual Studies',
    avatar: '/avatars/hana.svg',
    interests: ['Sketching', 'Behavioural econ', 'Watercolour', 'Cycling'],
    createdAt: '2026-08-01T09:00:00.000Z',
    communityFollowers: 690,
  },
];

export const DEMO_USER: User = {
  id: DEMO_USER_ID,
  username: 'mayastudies',
  displayName: 'Maya Chen',
  email: 'maya@timelarp.app',
  password: 'focus123',
  bio: 'CS + design. Turning 2am thoughts into shipped side projects and recording the messy middle. Second year, third coffee.',
  school: 'University of Leeds · Computer Science',
  avatar: '/avatars/maya.svg',
  interests: ['Web development', 'Design systems', 'Study with me', 'Matcha'],
  createdAt: '2026-08-02T09:00:00.000Z',
  communityFollowers: 128,
  isDemo: true,
};

// Assemble a deterministic starter avatar for every seeded student.
MOCK_USERS.forEach((user, index) => {
  user.avatarConfig = makeAvatarConfig(user.id, index);
});
DEMO_USER.avatarConfig = makeAvatarConfig(`${DEMO_USER.id}:maya`, 3);

function pickTitle(subject: string, index: number): string {
  const bank = TITLE_BANK[subject] ?? TITLE_BANK.Other;
  return bank[index % bank.length];
}

function pickActivity(subject: string, index: number): string {
  const bank = ACTIVITY_BANK[subject] ?? ACTIVITY_BANK.Other;
  return bank[index % bank.length];
}

function addSession(
  list: StudySession[],
  args: {
    id: string;
    userId: string;
    title: string;
    subject: string;
    activity: string;
    start: Date;
    durationMin: number;
  },
): StudySession {
  const end = new Date(args.start.getTime() + args.durationMin * 60_000);
  const session: StudySession = {
    id: args.id,
    userId: args.userId,
    title: args.title,
    subject: args.subject,
    activity: args.activity,
    startTime: args.start.toISOString(),
    endTime: end.toISOString(),
    durationSec: args.durationMin * 60,
    status: 'completed',
    source: 'seed',
    createdAt: end.toISOString(),
  };
  list.push(session);
  return session;
}

function buildDemoSessions(now: Date): StudySession[] {
  const sessions: StudySession[] = [];
  const dayPlan: Array<{ offset: number; count: number }> = [
    { offset: 0, count: 2 },
    { offset: 1, count: 2 },
    { offset: 2, count: 1 },
    { offset: 3, count: 2 },
    { offset: 4, count: 1 },
    // Five-day current streak ends here; day 5 and 6 are rest days.
    { offset: 7, count: 2 },
    { offset: 8, count: 1 },
    { offset: 9, count: 1 },
    { offset: 10, count: 2 },
    { offset: 11, count: 1 },
    { offset: 12, count: 1 },
    { offset: 13, count: 2 },
    { offset: 14, count: 1 },
    // Eight-day longest streak: offsets 7–14.
    { offset: 17, count: 1 },
    { offset: 18, count: 2 },
    { offset: 19, count: 1 },
    { offset: 20, count: 1 },
    { offset: 22, count: 1 },
    { offset: 23, count: 2 },
    { offset: 24, count: 1 },
    { offset: 25, count: 1 },
    { offset: 28, count: 1 },
    { offset: 29, count: 2 },
    { offset: 30, count: 1 },
    { offset: 33, count: 1 },
    { offset: 34, count: 1 },
    { offset: 35, count: 2 },
    { offset: 36, count: 1 },
    { offset: 37, count: 1 },
    { offset: 41, count: 1 },
    { offset: 42, count: 2 },
    { offset: 43, count: 1 },
    { offset: 47, count: 1 },
    { offset: 48, count: 1 },
    { offset: 49, count: 2 },
    { offset: 54, count: 1 },
    { offset: 55, count: 2 },
    { offset: 56, count: 1 },
    { offset: 60, count: 1 },
  ];
  const subjectCycle = [
    'Computer Science',
    'Mathematics',
    'Design',
    'Literature',
    'Biology',
    'Computer Science',
    'Psychology',
    'Mathematics',
    'Design',
    'Computer Science',
    'Literature',
    'Biology',
  ];
  const rng = mulberry32(20261223);
  const titleCounts: Record<string, number> = {};
  let counter = 0;

  // Today's sessions end just before "now" so the dashboard always has today's activity.
  const todayDurations = [48, 72];
  let cursorEnd = subMinutes(now, 8);
  for (let j = todayDurations.length - 1; j >= 0; j -= 1) {
    const durationMin = todayDurations[j];
    const subject = subjectCycle[counter % subjectCycle.length];
    const titleIdx = titleCounts[subject] ?? 0;
    titleCounts[subject] = titleIdx + 1;
    const start = new Date(cursorEnd.getTime() - durationMin * 60_000);
    addSession(sessions, {
      id: `sess-maya-${counter}`,
      userId: DEMO_USER_ID,
      title: pickTitle(subject, titleIdx),
      subject,
      activity: pickActivity(subject, titleIdx),
      start,
      durationMin,
    });
    counter += 1;
    cursorEnd = new Date(start.getTime() - 35 * 60_000);
  }

  for (const day of dayPlan) {
    if (day.offset === 0) continue;
    const dayDate = subDays(now, day.offset);
    const times = day.count === 2 ? [9.5, 16.25] : [day.offset % 2 === 0 ? 18.5 : 14.75];
    for (let j = 0; j < day.count; j += 1) {
      const subject = subjectCycle[(counter + j) % subjectCycle.length];
      const titleIdx = titleCounts[subject] ?? 0;
      titleCounts[subject] = titleIdx + 1;
      const durationMin = 30 + Math.round((rng() * 75) / 5) * 5;
      const start = new Date(dayDate);
      const hourFloat = times[j] + Math.floor(rng() * 3) * 0.25;
      start.setHours(Math.floor(hourFloat), Math.round((hourFloat % 1) * 60) + 5, 0, 0);
      addSession(sessions, {
        id: `sess-maya-${counter}`,
        userId: DEMO_USER_ID,
        title: pickTitle(subject, titleIdx),
        subject,
        activity: pickActivity(subject, titleIdx),
        start,
        durationMin: Math.max(25, Math.min(110, durationMin)),
      });
      counter += 1;
    }
  }
  return sessions;
}

interface MockPlan {
  userId: string;
  primary: string;
  secondary: string[];
  offsets: number[];
  seed: number;
  startHour: number;
}

function buildMockSessions(now: Date): StudySession[] {
  const plans: MockPlan[] = [
    {
      userId: 'u_ava',
      primary: 'Biology',
      secondary: ['Chemistry', 'Psychology'],
      offsets: [0, 1, 2, 3, 5, 6, 7, 8, 10, 12, 13, 15, 17, 19, 22, 24, 26],
      seed: 101,
      startHour: 8,
    },
    {
      userId: 'u_leo',
      primary: 'Computer Science',
      secondary: ['Mathematics', 'Physics'],
      offsets: [0, 1, 2, 4, 5, 6, 7, 9, 10, 12, 14, 16, 18, 20, 23, 25, 28],
      seed: 202,
      startHour: 21,
    },
    {
      userId: 'u_noor',
      primary: 'Literature',
      secondary: ['History', 'Languages'],
      offsets: [0, 1, 3, 4, 5, 8, 9, 11, 13, 15, 18, 20, 22, 25, 27],
      seed: 303,
      startHour: 10,
    },
    {
      userId: 'u_ines',
      primary: 'Mathematics',
      secondary: ['Physics', 'Computer Science'],
      offsets: [0, 1, 2, 3, 4, 5, 6, 8, 9, 11, 12, 14, 16, 19, 21, 24, 27, 30],
      seed: 404,
      startHour: 17,
    },
    {
      userId: 'u_theo',
      primary: 'Design',
      secondary: ['Art', 'Business'],
      offsets: [0, 2, 3, 5, 7, 8, 10, 12, 14, 16, 19, 21, 24, 26],
      seed: 505,
      startHour: 11,
    },
    {
      userId: 'u_sam',
      primary: 'Chemistry',
      secondary: ['Biology', 'Physics'],
      offsets: [0, 1, 2, 4, 6, 7, 9, 11, 13, 15, 17, 19, 22, 24, 26, 29],
      seed: 606,
      startHour: 19,
    },
    {
      userId: 'u_hana',
      primary: 'Art',
      secondary: ['Business', 'Psychology'],
      offsets: [0, 1, 3, 5, 6, 8, 10, 13, 15, 17, 20, 23, 25, 28],
      seed: 707,
      startHour: 15,
    },
  ];

  const sessions: StudySession[] = [];
  for (const plan of plans) {
    const rng = mulberry32(plan.seed);
    const titleCounts: Record<string, number> = {};
    plan.offsets.forEach((offset, idx) => {
      const subject =
        idx % 4 === 3 || idx % 7 === 5
          ? plan.secondary[Math.floor(rng() * plan.secondary.length)]
          : plan.primary;
      const titleIdx = titleCounts[subject] ?? 0;
      titleCounts[subject] = titleIdx + 1;
      const durationMin = Math.max(40, Math.round((55 + rng() * 65) / 5) * 5);
      let start: Date;
      if (offset === 0) {
        start = new Date(now.getTime() - (durationMin + 20) * 60_000);
      } else {
        const day = subDays(now, offset);
        const hour = Math.min(22, plan.startHour + Math.floor(rng() * 3));
        start = new Date(day);
        start.setHours(hour, 10 + Math.floor(rng() * 4) * 10, 0, 0);
      }
      addSession(sessions, {
        id: `sess-${plan.userId.replace('u_', '')}-${idx}`,
        userId: plan.userId,
        title: pickTitle(subject, titleIdx),
        subject,
        activity: pickActivity(subject, titleIdx),
        start,
        durationMin,
      });
    });
  }
  return sessions;
}

const SAMPLE_RECORDINGS: RecordingMeta[] = [
  {
    id: 'rec-sample-01',
    userId: 'u_maya',
    title: 'Building my portfolio from scratch',
    source: 'sample',
    url: '/samples/coding-sprint.mp4',
    poster: '/samples/posters/coding-sprint.jpg',
    mimeType: 'video/mp4',
    width: 640,
    height: 360,
    durationSec: 2.9,
    sizeBytes: 179_346,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'rec-sample-02',
    userId: 'u_ava',
    title: 'Cell bio before the library opens',
    source: 'sample',
    url: '/samples/library-grind.mp4',
    poster: '/samples/posters/library-grind.jpg',
    mimeType: 'video/mp4',
    width: 640,
    height: 360,
    durationSec: 3.4,
    sizeBytes: 267_209,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'rec-sample-03',
    userId: 'u_leo',
    title: 'Algorithms until my brain buffers',
    source: 'sample',
    url: '/samples/boy-study.mp4',
    poster: '/samples/posters/boy-study.jpg',
    mimeType: 'video/mp4',
    width: 640,
    height: 360,
    durationSec: 2.0,
    sizeBytes: 103_789,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'rec-sample-04',
    userId: 'u_noor',
    title: 'Woolf, marginalia, and a very large coffee',
    source: 'sample',
    url: '/samples/reading-window.mp4',
    poster: '/samples/posters/reading-window.jpg',
    mimeType: 'video/mp4',
    width: 640,
    height: 360,
    durationSec: 3.4,
    sizeBytes: 202_539,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'rec-sample-05',
    userId: 'u_ines',
    title: 'Integration by parts (again)',
    source: 'sample',
    url: '/samples/math-notes.mp4',
    poster: '/samples/posters/math-notes.jpg',
    mimeType: 'video/mp4',
    width: 640,
    height: 360,
    durationSec: 2.6,
    sizeBytes: 219_159,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'rec-sample-06',
    userId: 'u_theo',
    title: 'Type specimen sprint',
    source: 'sample',
    url: '/samples/figure-drawing.mp4',
    poster: '/samples/posters/figure-drawing.jpg',
    mimeType: 'video/mp4',
    width: 640,
    height: 360,
    durationSec: 3.4,
    sizeBytes: 145_808,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'rec-sample-07',
    userId: 'u_sam',
    title: 'Organic chem, no shortcuts',
    source: 'sample',
    url: '/samples/writing-notes.mp4',
    poster: '/samples/posters/writing-notes.jpg',
    mimeType: 'video/mp4',
    width: 640,
    height: 360,
    durationSec: 3.4,
    sizeBytes: 117_124,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'rec-sample-08',
    userId: 'u_hana',
    title: 'Sketchbook reset',
    source: 'sample',
    url: '/samples/art-studio.mp4',
    poster: '/samples/posters/art-studio.jpg',
    mimeType: 'video/mp4',
    width: 640,
    height: 360,
    durationSec: 3.4,
    sizeBytes: 145_252,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'rec-sample-09',
    userId: 'u_maya',
    title: 'Notebook pages before noon',
    source: 'sample',
    url: '/samples/desk-reset.mp4',
    poster: '/samples/posters/desk-reset.jpg',
    mimeType: 'video/mp4',
    width: 640,
    height: 360,
    durationSec: 3.0,
    sizeBytes: 229_118,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'rec-sample-10',
    userId: 'u_noor',
    title: 'Essay planning in the quiet hour',
    source: 'sample',
    url: '/samples/classroom-notes.mp4',
    poster: '/samples/posters/classroom-notes.jpg',
    mimeType: 'video/mp4',
    width: 640,
    height: 360,
    durationSec: 3.4,
    sizeBytes: 121_173,
    createdAt: new Date().toISOString(),
  },
];

function buildPosts(now: Date): Post[] {
  return [
    {
      id: 'post-02',
      userId: 'u_ava',
      recordingId: 'rec-sample-02',
      title: 'Cell bio before the library opens',
      caption:
        'The 8am library is undefeated. One chapter, two coffees, zero notifications. Who else gets their best work done before campus wakes up?',
      subject: 'Biology',
      activity: 'Revision',
      focusDurationSec: 105 * 60,
      createdAt: subMinutes(now, 42).toISOString(),
      guestLikes: 186,
      guestSaves: 24,
    },
    {
      id: 'post-03',
      userId: 'u_leo',
      recordingId: 'rec-sample-03',
      title: 'Algorithms until my brain buffers',
      caption:
        'Graph traversal finally clicked somewhere around minute 70. The timelapse makes it look like I knew what I was doing the whole time.',
      subject: 'Computer Science',
      activity: 'Problem sets',
      focusDurationSec: 140 * 60,
      createdAt: subHours(now, 2.3).toISOString(),
      guestLikes: 342,
      guestSaves: 61,
    },
    {
      id: 'post-04',
      userId: 'u_noor',
      recordingId: 'rec-sample-04',
      title: 'Woolf, marginalia, and a very large coffee',
      caption:
        'Sunday syllabus: one chapter of Mrs Dalloway and a flat white the size of my head. I annotated the same paragraph four times and I regret nothing.',
      subject: 'Literature',
      activity: 'Reading',
      focusDurationSec: 90 * 60,
      createdAt: subHours(now, 5.1).toISOString(),
      guestLikes: 231,
      guestSaves: 48,
    },
    {
      id: 'post-01',
      userId: 'u_maya',
      recordingId: 'rec-sample-01',
      title: 'Building my portfolio from scratch',
      caption:
        'Three coffees, one navbar, and a small war with CSS grid. Recording these sessions keeps me honest — the messy middle counts too.',
      subject: 'Computer Science',
      activity: 'Deep work',
      focusDurationSec: 130 * 60,
      createdAt: subHours(now, 8.4).toISOString(),
      guestLikes: 214,
      guestSaves: 37,
    },
    {
      id: 'post-05',
      userId: 'u_ines',
      recordingId: 'rec-sample-05',
      title: 'Integration by parts (again)',
      caption:
        'Every time I think I understand integration by parts, a new problem humbles me. Worked examples until the pattern finally showed up.',
      subject: 'Mathematics',
      activity: 'Problem sets',
      focusDurationSec: 125 * 60,
      createdAt: subHours(now, 26).toISOString(),
      guestLikes: 164,
      guestSaves: 29,
    },
    {
      id: 'post-06',
      userId: 'u_theo',
      recordingId: 'rec-sample-06',
      title: 'Type specimen sprint',
      caption:
        'One hour, six layouts, a lot of pencil shavings. Trying to stop polishing the first idea and just get the options on paper.',
      subject: 'Design',
      activity: 'Project',
      focusDurationSec: 110 * 60,
      createdAt: subHours(now, 31).toISOString(),
      guestLikes: 198,
      guestSaves: 42,
    },
    {
      id: 'post-08',
      userId: 'u_hana',
      recordingId: 'rec-sample-08',
      title: 'Sketchbook reset',
      caption:
        'Fifty-five minutes of not being good at painting, on purpose. It counts as studying if it makes the rest of the week feel lighter, right?',
      subject: 'Art',
      activity: 'Practice',
      focusDurationSec: 55 * 60,
      createdAt: subHours(now, 50).toISOString(),
      guestLikes: 276,
      guestSaves: 33,
    },
    {
      id: 'post-07',
      userId: 'u_sam',
      recordingId: 'rec-sample-07',
      title: 'Organic chem, no shortcuts',
      caption:
        'Mechanism practice. Wrote the same reaction out six times until the arrows stopped feeling random. Send snacks.',
      subject: 'Chemistry',
      activity: 'Revision',
      focusDurationSec: 80 * 60,
      createdAt: subHours(now, 72).toISOString(),
      guestLikes: 121,
      guestSaves: 17,
    },
    {
      id: 'post-09',
      userId: 'u_maya',
      recordingId: 'rec-sample-09',
      title: 'Notebook pages before noon',
      caption:
        'A slower one today. Coffee, notes, phone in the other room. The fancy overlays can wait — sometimes you just need to fill the page.',
      subject: 'Biology',
      activity: 'Note-taking',
      focusDurationSec: 75 * 60,
      createdAt: subHours(now, 96).toISOString(),
      guestLikes: 97,
      guestSaves: 14,
    },
    {
      id: 'post-10',
      userId: 'u_noor',
      recordingId: 'rec-sample-10',
      title: 'Essay planning in the quiet hour',
      caption:
        'Argument maps, sticky notes and the oldest trick in the book: writing the introduction last. Two hours that saved me from a very bad first draft.',
      subject: 'Literature',
      activity: 'Essay writing',
      focusDurationSec: 155 * 60,
      createdAt: subHours(now, 132).toISOString(),
      guestLikes: 152,
      guestSaves: 21,
    },
  ];
}

const COMMENT_SEEDS: Array<{
  postId: string;
  userId: string;
  text: string;
  frac: number;
}> = [
  { postId: 'post-02', userId: 'u_sam', text: 'library before it gets busy is elite behaviour', frac: 0.18 },
  { postId: 'post-02', userId: 'u_maya', text: 'the consistency!! good luck with the cell bio test', frac: 0.34 },
  { postId: 'post-02', userId: 'u_hana', text: 'okay the lighting is so calm. saving this as morning motivation', frac: 0.55 },
  { postId: 'post-03', userId: 'u_maya', text: 'watching the bug disappear at 0:04 healed something in me', frac: 0.16 },
  { postId: 'post-03', userId: 'u_theo', text: 'the discipline of staying off your phone for 2+ hours. respect', frac: 0.4 },
  { postId: 'post-04', userId: 'u_maya', text: 'Woolf + a very large coffee is the only correct formula', frac: 0.2 },
  { postId: 'post-04', userId: 'u_hana', text: 'saving this as my sign to read before bed instead of scrolling', frac: 0.45 },
  { postId: 'post-01', userId: 'u_leo', text: 'the timelapse makes it look like you type 400 wpm. also that timer widget is clean', frac: 0.22 },
  { postId: 'post-01', userId: 'u_ines', text: 'the little timer in the corner is oddly motivating', frac: 0.48 },
  { postId: 'post-01', userId: 'u_noor', text: 'the messy middle absolutely counts. rooting for the portfolio!', frac: 0.66 },
  { postId: 'post-05', userId: 'u_ava', text: 'the worked examples look so neat. mine are always chaos', frac: 0.24 },
  { postId: 'post-05', userId: 'u_leo', text: 'integration by parts is just the product rule in a trench coat', frac: 0.58 },
  { postId: 'post-06', userId: 'u_noor', text: 'the type specimen looks gorgeous, would love a close-up', frac: 0.3 },
  { postId: 'post-06', userId: 'u_maya', text: 'the hand-lettering!! you have to post the final boards', frac: 0.52 },
  { postId: 'post-08', userId: 'u_noor', text: 'the colours are unreal. also “sketchbook reset” is now a thing I need', frac: 0.24 },
  { postId: 'post-08', userId: 'u_maya', text: '55 minutes of calm. this is the energy', frac: 0.55 },
  { postId: 'post-07', userId: 'u_ava', text: 'organic chem survivors unite', frac: 0.2 },
  { postId: 'post-07', userId: 'u_ines', text: 'the arrows are so tidy, mine always look like spider diagrams', frac: 0.5 },
  { postId: 'post-09', userId: 'u_ava', text: 'the notebook aesthetic is doing it for me', frac: 0.22 },
  { postId: 'post-09', userId: 'u_sam', text: 'biology notes always hit different with a coffee nearby', frac: 0.48 },
  { postId: 'post-10', userId: 'u_leo', text: 'quiet-hour essay planning is a superpower. writing the intro last is so real', frac: 0.3 },
  { postId: 'post-10', userId: 'u_ines', text: 'the notebook at the end, so satisfying', frac: 0.62 },
];

function buildComments(posts: Post[], now: Date): Comment[] {
  return COMMENT_SEEDS.map((seed, index) => {
    const post = posts.find((p) => p.id === seed.postId);
    const created = post ? new Date(post.createdAt) : subHours(now, 5);
    const span = Math.max(5 * 60_000, now.getTime() - created.getTime());
    const when = new Date(Math.min(now.getTime(), created.getTime() + span * seed.frac));
    return {
      id: `comment-seed-${String(index + 1).padStart(2, '0')}`,
      postId: seed.postId,
      userId: seed.userId,
      text: seed.text,
      createdAt: when.toISOString(),
    };
  });
}

function buildFollows(now: Date): Follow[] {
  const pairs: Array<[string, string]> = [
    ['u_ava', 'u_maya'],
    ['u_leo', 'u_maya'],
    ['u_noor', 'u_maya'],
    ['u_ines', 'u_maya'],
    ['u_sam', 'u_maya'],
    ['u_hana', 'u_maya'],
    ['u_maya', 'u_ava'],
    ['u_maya', 'u_leo'],
    ['u_maya', 'u_noor'],
    ['u_maya', 'u_ines'],
    ['u_maya', 'u_theo'],
    ['u_ava', 'u_leo'],
    ['u_ava', 'u_noor'],
    ['u_ava', 'u_ines'],
    ['u_ava', 'u_sam'],
    ['u_ava', 'u_hana'],
    ['u_leo', 'u_ava'],
    ['u_leo', 'u_noor'],
    ['u_leo', 'u_ines'],
    ['u_leo', 'u_theo'],
    ['u_noor', 'u_ava'],
    ['u_noor', 'u_ines'],
    ['u_noor', 'u_hana'],
    ['u_ines', 'u_ava'],
    ['u_ines', 'u_leo'],
    ['u_ines', 'u_theo'],
    ['u_ines', 'u_sam'],
    ['u_theo', 'u_noor'],
    ['u_theo', 'u_leo'],
    ['u_theo', 'u_hana'],
    ['u_sam', 'u_ava'],
    ['u_sam', 'u_leo'],
    ['u_sam', 'u_ines'],
    ['u_sam', 'u_hana'],
    ['u_hana', 'u_noor'],
    ['u_hana', 'u_theo'],
    ['u_hana', 'u_ava'],
  ];
  return pairs.map(([followerId, followingId], index) => ({
    id: `follow-seed-${index + 1}`,
    followerId,
    followingId,
    createdAt: subDays(now, 12 + index).toISOString(),
  }));
}

function buildNotifications(now: Date): AppNotification[] {
  return [
    {
      id: 'notif-01',
      userId: DEMO_USER_ID,
      type: 'like',
      actorId: 'u_ava',
      postId: 'post-01',
      title: 'Ava Okafor liked your timelapse',
      body: '“Building my portfolio from scratch” just got some love.',
      createdAt: subHours(now, 1.1).toISOString(),
      read: false,
    },
    {
      id: 'notif-02',
      userId: DEMO_USER_ID,
      type: 'comment',
      actorId: 'u_leo',
      postId: 'post-01',
      title: 'Leo Park commented on your timelapse',
      body: '“the timelapse makes it look like you type 400 wpm. also that timer widget is clean”',
      createdAt: subHours(now, 2.6).toISOString(),
      read: false,
    },
    {
      id: 'notif-03',
      userId: DEMO_USER_ID,
      type: 'achievement',
      title: 'Five-day streak unlocked',
      body: 'You’ve shown up five days in a row. Your consistency card is ready to share.',
      createdAt: subHours(now, 3.2).toISOString(),
      read: false,
    },
    {
      id: 'notif-04',
      userId: DEMO_USER_ID,
      type: 'follow',
      actorId: 'u_ines',
      title: 'Inês Costa started following you',
      body: 'Check out her profile and follow back if you like her problem-set sessions.',
      createdAt: subHours(now, 21).toISOString(),
      read: false,
    },
    {
      id: 'notif-05',
      userId: DEMO_USER_ID,
      type: 'mention',
      actorId: 'u_noor',
      postId: 'post-10',
      title: 'Noor Haddad mentioned you',
      body: '“@mayastudies this essay planning setup is your sign to post the chapter three notes”',
      createdAt: subHours(now, 44).toISOString(),
      read: true,
    },
    {
      id: 'notif-06',
      userId: DEMO_USER_ID,
      type: 'like',
      actorId: 'u_hana',
      postId: 'post-09',
      title: 'Hana Sato and 22 others liked your timelapse',
      body: '“Notebook pages before noon” is finding its people.',
      createdAt: subHours(now, 80).toISOString(),
      read: true,
    },
    {
      id: 'notif-07',
      userId: DEMO_USER_ID,
      type: 'comment',
      actorId: 'u_sam',
      postId: 'post-09',
      title: 'Sam Rivera commented on your timelapse',
      body: '“biology notes always hit different with a coffee nearby”',
      createdAt: subHours(now, 90).toISOString(),
      read: true,
    },
    {
      id: 'notif-08',
      userId: DEMO_USER_ID,
      type: 'follow',
      actorId: 'u_theo',
      title: 'Theo Bennett started following you',
      body: 'You now have 40 followers in the TimeLarp community.',
      createdAt: subDays(now, 6).toISOString(),
      read: true,
    },
  ];
}

export function buildSeedState(now: Date = new Date()): PersistedState {
  const users: User[] = [DEMO_USER, ...MOCK_USERS];
  const posts = buildPosts(now);
  const comments = buildComments(posts, now);
  const follows = buildFollows(now);
  const likes: Like[] = [
    { id: 'like-seed-1', postId: 'post-02', userId: DEMO_USER_ID, createdAt: subMinutes(now, 20).toISOString() },
    { id: 'like-seed-2', postId: 'post-04', userId: DEMO_USER_ID, createdAt: subHours(now, 4).toISOString() },
    { id: 'like-seed-3', postId: 'post-05', userId: DEMO_USER_ID, createdAt: subHours(now, 22).toISOString() },
    { id: 'like-seed-4', postId: 'post-08', userId: DEMO_USER_ID, createdAt: subHours(now, 44).toISOString() },
  ];
  const saves: SavedPost[] = [
    { id: 'save-seed-1', postId: 'post-06', userId: DEMO_USER_ID, createdAt: subHours(now, 28).toISOString() },
    { id: 'save-seed-2', postId: 'post-04', userId: DEMO_USER_ID, createdAt: subHours(now, 4).toISOString() },
  ];
  const sessions = [...buildDemoSessions(now), ...buildMockSessions(now)];

  return {
    version: STATE_VERSION,
    users,
    currentUserId: null,
    posts,
    comments,
    likes,
    saves,
    follows,
    notifications: buildNotifications(now),
    sessions,
    recordings: SAMPLE_RECORDINGS,
    drafts: [],
    preferences: { ...DEFAULT_PREFERENCES },
  };
}

export function titleBankFor(subject: string): string[] {
  return TITLE_BANK[subject] ?? TITLE_BANK.Other;
}
