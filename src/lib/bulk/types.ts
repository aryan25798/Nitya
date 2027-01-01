export type BulkOperationType =
  | 'bulk_create'
  | 'bulk_update'
  | 'bulk_delete'
  | 'bulk_archive'
  | 'bulk_restore'
  | 'bulk_publish'
  | 'bulk_unpublish'
  | 'bulk_category'
  | 'bulk_status'
  | 'bulk_language'
  | 'bulk_metadata'
  | 'bulk_import'
  | 'bulk_export';

export type BulkTargetEntity = 'scriptures' | 'users' | 'festivals' | 'puja_guides' | 'playlists' | 'routines';

export type BulkSelectionSpec =
  | { mode: 'ids'; ids: string[] }
  | {
      mode: 'filter';
      filters: {
        search?: string;
        category?: string;
        status?: string;
        publicationStatus?: string;
        verificationStatus?: string;
        language?: string;
      };
      excludeIds?: string[];
    };

export interface BulkJobRow {
  id: string;
  idempotency_key: string;
  operation_type: BulkOperationType;
  target_entity: BulkTargetEntity;
  initiated_by_admin_id: string | null;
  approved_by_admin_id: string | null;
  requires_approval: boolean;
  status:
    | 'pending'
    | 'validating'
    | 'awaiting_approval'
    | 'running'
    | 'paused'
    | 'cancelling'
    | 'cancelled'
    | 'partially_completed'
    | 'completed'
    | 'failed';
  chunk_size: number;
  total_count: number;
  processed_count: number;
  succeeded_count: number;
  failed_count: number;
  skipped_count: number;
  last_checkpoint_offset: number;
  selection_spec: BulkSelectionSpec;
  payload: Record<string, unknown>;
  export_format: string | null;
  export_expires_at: string | null;
  error_summary: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BulkPreviewResult {
  targetEntity: BulkTargetEntity;
  operationType: BulkOperationType;
  affectedCount: number;
  invalidCount: number;
  warnings: string[];
  sampleRecords: Array<{ id: string; label: string; currentStatus?: string }>;
  requiresStrongConfirmation: boolean;
  requiresDualApproval: boolean;
}
