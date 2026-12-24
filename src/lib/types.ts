export type Role = 'owner' | 'member';
export type Status = 'todo' | 'in_progress' | 'ready' | 'done' | 'skipped';
export type Stage = 'script' | 'shooting' | 'edit' | 'review' | 'brand_review' | 'revision' | 'upload';
export type EffStatus = Status | 'overdue';
export type Schedule = 'daily' | 'weekly' | 'flex';

export interface ReminderCfg { on: boolean; time: string }
export type ReminderKey = 'brief' | 'start' | 'check' | 'remain' | 'eod';

export interface Profile {
  id: string;
  name: string;
  avatar: 'kira' | 'nofri';
  role: Role;
  device: 'ios' | 'android' | 'desktop' | null;
  warmup_minutes: number;
  draft_minutes?: number;
  edit_minutes?: number;
  reminder_times: Record<ReminderKey, ReminderCfg>;
}

export interface Brand {
  id: string;
  name: string;
  ink: string;
  bg: string;
  schedule: Schedule;
  target_min: number;
  target_max: number;
  default_creator: string | null;
  default_talent: string | null;
  default_uploader: string | null;
  default_deadline: string;
  default_shoot: string | null;
  deal_until: string | null;
  status: 'active' | 'archived' | 'deleted';
  brief?: BrandBrief;
  skip_missed?: boolean;
  sort: number;
  created_at: string;
}

export interface Task {
  id: string;
  brand_id: string | null;
  title: string;
  date: string;
  due_date: string;
  due_time: string;
  shoot_time: string | null;
  creator_id: string | null;
  talent_id: string | null;
  uploader_id: string | null;
  status: Status;
  notes: string;
  drive_url: string;
  reference_url: string;
  published_url: string;
  is_custom: boolean;
  gen_key: string | null;
  completed_at: string | null;
  created_by: string | null;
  created_at: string;
  stage?: Stage | null;
  revisions?: number;
  links?: Partial<Record<Platform, string>>;
  deleted_at?: string | null;
}

export interface TalentReminder {
  id: string;
  task_id: string;
  person_id: string;
  kind: 'draft' | 'warmup' | 'shooting' | 'edit' | 'upload';
  remind_at: string;
  done: boolean;
}

export interface Message {
  id: string;
  from_id: string;
  to_id: string;
  task_id: string | null;
  kind: string;
  body: string;
  send_at: string;
  repeat_minutes: number | null;
  acked_at: string | null;
  created_at: string;
}

export type Platform = 'instagram' | 'tiktok' | 'youtube' | 'other';
export interface BrandBrief { cta?: string; hashtags?: string; mentions?: string; dos?: string; donts?: string; format?: string; notes?: string }

export interface Idea { id: string; title: string; notes: string; brand_id: string | null; used_task_id: string | null; created_by: string | null; created_at: string }

export type Currency = 'USD' | 'IDR';
export type EarnStatus = 'masuk' | 'pending' | 'frozen';
export interface EarnBrand { id: string; name: string; amount: number; currency: Currency; status: EarnStatus; owner_id: string | null; brand_id: string | null; created_at: string }
export interface EarnHistory { id: string; earn_brand_id: string; kind: 'add' | 'edit' | 'new'; amount: number; paid_amount: number; paid_currency: Currency; currency: Currency; after: number; status: EarnStatus | null; created_by: string | null; created_at: string }
