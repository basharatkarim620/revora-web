export type UserRole = 'PLAYER' | 'ORGANIZER' | 'ADMIN';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  username: string;
  free_fire_ign: string;
  free_fire_uid: string;
  preferred_mode: string;
  team_name: string;
  role: UserRole;
  wallet_balance: number;
  booyah_count: number;
  total_matches: number;
  total_kills: number;
  avatar_url: string;
  mobile_number: string | null;
  created_at: string;
  updated_at: string;
}

export interface HomeBanner {
  id: string;
  title: string;
  image_url: string;
  storage_path: string | null;
  is_active: boolean;
  display_order: number;
  destination_type: string;
  destination_value: string;
  start_at: string | null;
  end_at: string | null;
}

export interface Tournament {
  id: string;
  title: string;
  game_mode: string;
  map: string;
  match_type: string;
  entry_fee_ac: number;
  prize_pool_ac: number;
  per_kill_ac: number;
  max_slots: number;
  registered_slots: number;
  status: string;
  start_time: string;
  room_released: boolean;
  rules: string;
  banner_url: string;
  reward_notes: string;
  created_at: string;
  updated_at: string;
  organizer_id: string | null;
  format: string;
}

export interface TournamentMatch {
  id: string;
  tournament_id: string;
  match_number: number;
  map_name: string;
  status: string;
  start_time: string;
  created_at: string;
}

export interface TournamentResult {
  id: string;
  tournament_id: string;
  match_id: string | null;
  winner_team_name: string;
  winner_leader_name: string;
  kills: number;
  rank: number;
  prize_amount_ac: number;
  placement_reward_ac: number;
  kill_reward_ac: number;
  total_reward_ac: number;
  payout_status: string;
  created_at: string;
}

export interface Registration {
  id: string;
  tournament_id: string;
  user_id: string;
  team_name: string;
  ign: string;
  game_uid: string;
  contact_phone: string;
  slot_number: number;
  status: string;
  payment_status: string;
  created_at: string;
  tournaments?: Partial<Tournament> | null;
}

export interface RoomAccessResponse {
  status: 'success' | 'error';
  authorized: boolean;
  message?: string;
  room_id?: string;
  room_password?: string;
  room_released?: boolean;
  tournament_id?: string;
  match_id?: string;
}

export interface WalletSettings {
  id: string;
  conversion_rate: number;
  min_deposit_inr: number;
  max_deposit_inr: number;
  min_withdrawal_ac: number;
  max_withdrawal_ac: number;
  is_deposit_enabled: boolean;
  is_withdrawal_enabled: boolean;
  is_coin_entry_enabled: boolean;
  is_reward_credit_enabled: boolean;
  admin_upi_id: string;
  admin_payee_name: string;
  admin_qr_code_url: string;
  deposit_instructions: string;
  withdrawal_instructions: string;
  updated_at: string;
}

export interface WalletAccount {
  id: string;
  user_id: string;
  currency_code: string;
  available_balance: number;
  pending_balance: number;
  created_at: string;
  updated_at: string;
}

export interface WalletLedgerEntry {
  id: string;
  account_id: string;
  user_id: string;
  transaction_type: string;
  direction: string;
  amount: number;
  balance_before: number;
  balance_after: number;
  description: string;
  reference_id: string | null;
  idempotency_key: string | null;
  created_at: string;
}

export interface WalletDeposit {
  id: string;
  user_id: string;
  amount_inr_paise: number;
  coin_amount: number;
  utr_number: string;
  payer_upi_id: string;
  screenshot_uri: string | null;
  status: string;
  rejection_reason: string | null;
  created_at: string;
}

export interface WalletWithdrawal {
  id: string;
  user_id: string;
  coin_amount: number;
  amount_inr_paise: number;
  payout_mode: string;
  upi_id: string;
  status: string;
  payout_reference: string | null;
  rejection_reason: string | null;
  created_at: string;
}

export interface Championship {
  id: string;
  owner_user_id: string;
  title: string;
  description: string;
  game_mode: string;
  status: string;
  cover_image_url: string;
  rules: string;
  prize_pool: number;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
}

export interface ChampionshipStage {
  id: string;
  championship_id: string;
  stage_number: number;
  name: string;
  status: string;
  starts_at: string | null;
  ends_at: string | null;
}

export interface ChampionshipMatch {
  id: string;
  championship_id: string;
  stage_id: string;
  match_number: number;
  map_name: string;
  scheduled_at: string | null;
  status: string;
  notes: string;
}

export interface ChampionshipStanding {
  championship_id: string;
  team_id: string;
  team_name: string;
  team_tag: string;
  logo_url: string;
  total_points: number;
  total_kills: number;
  matches_played: number;
  leaderboard_rank: number;
}

export interface Team {
  id: string;
  name: string;
  tag: string;
  logo_url: string;
  leader_user_id: string;
  game_mode: string;
  team_type: string;
  max_members: number;
  recruitment_status: string;
}

export interface UserNotification {
  id: string;
  user_id: string;
  notification_type: string;
  title: string;
  body: string;
  destination: string;
  entity_id: string | null;
  is_read: boolean;
  created_at: string;
  read_at: string | null;
}
