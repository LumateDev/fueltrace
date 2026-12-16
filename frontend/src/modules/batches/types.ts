export interface Batch {
  readonly number: string;
  readonly grade: string;
  readonly passportUrl: string;
  readonly verificationId?: string;
}

export interface CreateBatchInput {
  number: string;
  grade: string;
  passport: File | null;
}

export type CreateBatchResult =
  { success: true; batch: Batch } | { success: false; message: string };
