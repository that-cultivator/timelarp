import type { FriendlyBattle, GroupMessage, StudyGroup, User } from '../types';

export interface GroupSeedBundle {
  groups: StudyGroup[];
  groupMessages: GroupMessage[];
  battles: FriendlyBattle[];
}

function isoOffset(minutesDelta: number): string {
  return new Date(Date.now() + minutesDelta * 60_000).toISOString();
}

export function buildSeedGroups(users: User[], demoUserId: string): GroupSeedBundle {
  const ids = users.map((u) => u.id);
  const pick = (fallback: string, index: number) => ids[index] ?? fallback;

  const maya = users.find((u) => u.id === demoUserId)?.id ?? pick(demoUserId, 0);
  const others = ids.filter((id) => id !== maya);
  const u1 = others[0] ?? maya;
  const u2 = others[1] ?? u1;
  const u3 = others[2] ?? u2;
  const u4 = others[3] ?? u1;
  const u5 = others[4] ?? u2;

  const groups: StudyGroup[] = [
    {
      id: 'grp_builders',
      name: 'Late-night builders',
      description: 'Deep work sprints, code reviews, and friendly timers.',
      emoji: '⚡',
      accent: '#E52D40',
      memberIds: Array.from(new Set([maya, u1, u2, u3])),
      createdBy: u1,
      createdAt: isoOffset(-60 * 24 * 6),
    },
    {
      id: 'grp_bio',
      name: 'Bio & Pre-Med Crew',
      description: 'Flashcards, lab prep, and early morning check-ins.',
      emoji: '🧬',
      accent: '#0F766E',
      memberIds: Array.from(new Set([maya, u2, u4])),
      createdBy: maya,
      createdAt: isoOffset(-60 * 24 * 4),
    },
    {
      id: 'grp_library',
      name: 'Quiet Library Club',
      description: 'Silent reading blocks and calm weekend battles.',
      emoji: '📖',
      accent: '#4A7C8C',
      memberIds: Array.from(new Set([maya, u3, u5])),
      createdBy: u3,
      createdAt: isoOffset(-60 * 24 * 9),
    },
  ];

  const battles: FriendlyBattle[] = [
    {
      id: 'btl_graph_sprint',
      groupId: 'grp_builders',
      title: 'Graph theory sprint',
      subject: 'Computer Science',
      goalMinutes: 120,
      createdBy: u1,
      createdAt: isoOffset(-150),
      endsAt: isoOffset(60 * 5),
      participantIds: Array.from(new Set([maya, u1, u2, u3])),
      progressSec: {
        [u1]: 82 * 60,
        [maya]: 64 * 60,
        [u2]: 45 * 60,
        [u3]: 30 * 60,
      },
      status: 'active',
    },
    {
      id: 'btl_bio_lockin',
      groupId: 'grp_bio',
      title: 'Cellular pathways lock-in',
      subject: 'Biology',
      goalMinutes: 90,
      createdBy: maya,
      createdAt: isoOffset(-95),
      endsAt: isoOffset(60 * 14),
      participantIds: Array.from(new Set([maya, u2, u4])),
      progressSec: {
        [u2]: 55 * 60,
        [maya]: 40 * 60,
        [u4]: 25 * 60,
      },
      status: 'active',
    },
    {
      id: 'btl_finals_warmup',
      groupId: 'grp_library',
      title: 'Weekend reading clash',
      subject: 'Literature',
      goalMinutes: 60,
      createdBy: u3,
      createdAt: isoOffset(-60 * 30),
      endsAt: isoOffset(-60 * 6),
      participantIds: Array.from(new Set([maya, u3, u5])),
      progressSec: {
        [u3]: 75 * 60,
        [maya]: 62 * 60,
        [u5]: 48 * 60,
      },
      status: 'ended',
    },
  ];

  const groupMessages: GroupMessage[] = [
    {
      id: 'gmsg_1',
      groupId: 'grp_builders',
      senderId: u1,
      text: 'Anyone down for a friendly 2h graph sprint before dinner?',
      createdAt: isoOffset(-160),
      kind: 'chat',
    },
    {
      id: 'gmsg_2',
      groupId: 'grp_builders',
      senderId: u2,
      text: 'In. Starting the timer right after I refill my coffee.',
      createdAt: isoOffset(-154),
      kind: 'chat',
    },
    {
      id: 'gmsg_3',
      groupId: 'grp_builders',
      senderId: u1,
      text: 'Started a friendly battle: Graph theory sprint',
      createdAt: isoOffset(-150),
      kind: 'battle',
      battleId: 'btl_graph_sprint',
    },
    {
      id: 'gmsg_4',
      groupId: 'grp_builders',
      senderId: u1,
      text: 'Logged +30m in Graph theory sprint',
      createdAt: isoOffset(-42),
      kind: 'system',
      battleId: 'btl_graph_sprint',
    },
    {
      id: 'gmsg_5',
      groupId: 'grp_builders',
      senderId: maya,
      text: 'Catching up soon, just cracked Dijkstra optimization 🔥',
      createdAt: isoOffset(-18),
      kind: 'chat',
    },
    {
      id: 'gmsg_6',
      groupId: 'grp_bio',
      senderId: maya,
      text: 'Started a friendly battle: Cellular pathways lock-in',
      createdAt: isoOffset(-95),
      kind: 'battle',
      battleId: 'btl_bio_lockin',
    },
    {
      id: 'gmsg_7',
      groupId: 'grp_bio',
      senderId: u4,
      text: 'Anki deck is brutal today, staying in till 90m.',
      createdAt: isoOffset(-35),
      kind: 'chat',
    },
    {
      id: 'gmsg_8',
      groupId: 'grp_library',
      senderId: u3,
      text: 'Started a friendly battle: Weekend reading clash',
      createdAt: isoOffset(-60 * 30),
      kind: 'battle',
      battleId: 'btl_finals_warmup',
    },
    {
      id: 'gmsg_9',
      groupId: 'grp_library',
      senderId: u5,
      text: 'Good match everyone! Next one Sunday morning?',
      createdAt: isoOffset(-60 * 5),
      kind: 'chat',
    },
  ];

  return { groups, groupMessages, battles };
}
