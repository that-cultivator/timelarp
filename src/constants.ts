import type { CaptureResolution, ExportQuality, UserPreferences } from './types';

export interface SubjectMeta {
  name: string;
  category: SubjectCategory;
  color: string;
  soft: string;
}

export type SubjectCategory = 'STEM' | 'Humanities' | 'Social Sciences' | 'Creative' | 'Languages';

export const SUBJECT_CATEGORIES: SubjectCategory[] = [
  'STEM',
  'Humanities',
  'Social Sciences',
  'Creative',
  'Languages',
];

export const SUBJECTS: SubjectMeta[] = [
  { name: 'Computer Science', category: 'STEM', color: '#2D5743', soft: '#DCE8DF' },
  { name: 'Mathematics', category: 'STEM', color: '#3F6E8A', soft: '#DCE9F0' },
  { name: 'Biology', category: 'STEM', color: '#587A4A', soft: '#E4EDDC' },
  { name: 'Chemistry', category: 'STEM', color: '#B26A2E', soft: '#F7E7D5' },
  { name: 'Physics', category: 'STEM', color: '#4F5F8C', soft: '#E1E5F2' },
  { name: 'Literature', category: 'Humanities', color: '#8E4E3B', soft: '#F4E2DC' },
  { name: 'History', category: 'Humanities', color: '#8A6A3D', soft: '#F2E8D2' },
  { name: 'Design', category: 'Creative', color: '#8E4A60', soft: '#F4DFE6' },
  { name: 'Art', category: 'Creative', color: '#B05B6E', soft: '#F7E0E6' },
  { name: 'Business', category: 'Social Sciences', color: '#5A6650', soft: '#E7EADF' },
  { name: 'Psychology', category: 'Social Sciences', color: '#6B527E', soft: '#EBE1F2' },
  { name: 'Languages', category: 'Languages', color: '#9A7A2C', soft: '#F6ECCF' },
  { name: 'Other', category: 'STEM', color: '#6D675E', soft: '#EBE7DF' },
];

export const SUBJECT_NAMES = SUBJECTS.map((s) => s.name);

export const CATEGORY_FILTERS: Array<'All' | SubjectCategory> = [
  'All',
  ...SUBJECT_CATEGORIES,
];

export const getSubjectMeta = (name: string): SubjectMeta =>
  SUBJECTS.find((s) => s.name === name) ?? {
    name,
    category: 'STEM',
    color: '#6D675E',
    soft: '#EBE7DF',
  };

export const ACTIVITIES = [
  'Deep work',
  'Revision',
  'Problem sets',
  'Reading',
  'Essay writing',
  'Coding',
  'Note-taking',
  'Exam prep',
  'Project',
  'Practice',
  'Flashcards',
  'Lab work',
];

export const CAPTURE_INTERVALS = [
  { value: 4, label: '4× (4s → 1s)', short: '4×', hint: '4 seconds of real time per 1s of video' },
  { value: 10, label: '10× (10s → 1s)', short: '10×', hint: '10 seconds of real time per 1s of video' },
  { value: 25, label: '25× (25s → 1s)', short: '25×', hint: '25 seconds of real time per 1s of video' },
  { value: 50, label: '50× (50s → 1s)', short: '50×', hint: '50 seconds of real time per 1s of video' },
  { value: 100, label: '100× (100s → 1s)', short: '100×', hint: '100 seconds of real time per 1s of video' },
];

export const LOCKED_OUTPUT_FPS = 30;

export const OUTPUT_FPS_OPTIONS = [
  { value: 30, label: '30 fps', hint: 'Locked timelapse frame rate' },
];

export const CAPTURE_RESOLUTIONS: Record<
  CaptureResolution,
  { label: string; short: string; width: number; height: number; bitrate: number; hint: string }
> = {
  '480p': {
    label: '480p SD',
    short: '480p',
    width: 854,
    height: 480,
    bitrate: 2_500_000,
    hint: 'Lightweight and fast to stitch',
  },
  '720p': {
    label: '720p HD',
    short: '720p',
    width: 1280,
    height: 720,
    bitrate: 5_000_000,
    hint: 'Balanced clarity and size',
  },
  '1080p': {
    label: '1080p Full HD',
    short: '1080p',
    width: 1920,
    height: 1080,
    bitrate: 8_000_000,
    hint: 'Sharpest capture quality',
  },
};

export const EXPORT_QUALITIES: Array<{
  id: ExportQuality;
  label: string;
  width: number;
  height: number;
  bitrate: number;
  hint: string;
}> = [
  {
    id: '480p',
    label: '480p',
    width: 854,
    height: 480,
    bitrate: 2_500_000,
    hint: 'Lightweight · quick to share',
  },
  {
    id: '720p',
    label: '720p',
    width: 1280,
    height: 720,
    bitrate: 4_500_000,
    hint: 'Recommended · crisp HD',
  },
  {
    id: '1080p',
    label: '1080p',
    width: 1920,
    height: 1080,
    bitrate: 8_000_000,
    hint: 'Full HD · best for larger screens',
  },
];

export const getExportQuality = (id: ExportQuality) =>
  EXPORT_QUALITIES.find((q) => q.id === id) ?? EXPORT_QUALITIES[1];

export const DEFAULT_PREFERENCES: UserPreferences = {
  defaultSubject: 'Computer Science',
  defaultActivity: 'Deep work',
  defaultCaptureInterval: 10,
  defaultOutputFps: 30,
  defaultCaptureResolution: '720p',
  defaultExportQuality: '720p',
  mirrorCamera: false,
  autoplayFeed: true,
};

export const MILESTONES = [1, 3, 5, 7, 10, 14, 21, 30, 50, 100];
