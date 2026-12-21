import { ApiError } from '@/http';
import { t } from '@/locales';
import { createClientId } from '@/utils';
import { isDefiniteRejection } from './error-policy';
import type { QueryRuntime } from './runtime';

export async function writeFingerprint(content: string | Blob): Promise<string> {
  const bytes =
    typeof content === 'string' ? new TextEncoder().encode(content) : await content.arrayBuffer();
  // AI modified: HTTP deployments need the same SHA-256 receipt keys as secure contexts.
  if (!crypto.subtle) {
    const { sha256 } = await import('js-sha256');
    return sha256(bytes);
  }
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// AI modified: both upload entry points must resume the same account's receipt.
export async function uploadFingerprint(file: File) {
  return writeFingerprint(JSON.stringify([file.name, file.type, await writeFingerprint(file)]));
}

// AI modified: repeated explicit submissions recover the same receipt across a lost response or page reload.
export async function confirmWrite<T>(
  runtime: QueryRuntime,
  resource: string,
  fingerprint: () => Promise<string>,
  write: (operationId: string, context: string) => Promise<T>,
  verify: (operationId: string, context: string) => Promise<boolean>,
  requestedId?: string,
) {
  const generation = runtime.generation.value;
  const identity = runtime.identity.value;
  const target = await fingerprint();
  if (!identity || generation !== runtime.generation.value)
    throw new ApiError({ kind: 'not-executed', message: t('query.identityInvalidated') });
  const prior = runtime.operations.pending.value.find(
    (op) => op.accountId === identity.accountId && op.resource === resource && op.target === target,
  );
  if (prior?.status === 'pending')
    throw new ApiError({ kind: 'not-executed', message: t('query.pendingConflict') });
  // AI modified: a resumed tool call must reuse its original receipt after a reload.
  const operationId = prior?.operationId ?? requestedId ?? createClientId();
  if (prior) runtime.operations.update(operationId, { status: 'pending' });
  else if (
    !runtime.operations.add({
      operationId,
      resource,
      target,
      accountId: identity.accountId,
      action: 'create',
      status: 'pending',
      verificationAttempted: false,
    })
  ) {
    throw new ApiError({ kind: 'not-executed', message: t('query.registerFailed') });
  }
  // AI modified: a receipt alone confirms success but cannot supply the stored file ID.
  let saved: T | undefined;
  try {
    saved = await write(operationId, identity.context);
  } catch (error) {
    if (generation !== runtime.generation.value) throw error;
    if (isDefiniteRejection(error)) {
      // A permission denial on a retry says nothing about an earlier attempt.
      if (!prior || (error instanceof ApiError && error.code === 'OPERATION_RESOURCE_REMOVED'))
        runtime.operations.remove(operationId);
      else runtime.operations.update(operationId, { status: 'unknown' });
      throw error;
    }
    const confirmed = await verify(operationId, identity.context).catch(() => false);
    if (generation !== runtime.generation.value) throw error;
    if (!confirmed) {
      runtime.operations.update(operationId, { status: 'unknown', verificationAttempted: true });
      throw new ApiError({
        kind: 'unknown',
        code: 'WRITE_RECEIPT_PENDING',
        message: t('query.retryWithReceipt'),
        cause: error,
      });
    }
  }
  if (generation !== runtime.generation.value)
    throw new ApiError({ kind: 'not-executed', message: t('query.identityInvalidated') });
  runtime.operations.remove(operationId);
  return saved;
}
