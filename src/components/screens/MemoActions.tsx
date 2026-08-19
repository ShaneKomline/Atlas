'use client';

import { isViewOnly } from '@/lib/roles';
import { Button } from '@/components/ui/Button';
import { useUi } from '@/components/ui/UiProvider';

/** Memo actions — signing is a commit, so view-only roles cannot reach it (§4). */
export function MemoActions() {
  const { role, say } = useUi();
  const viewOnly = isViewOnly(role);

  return (
    <>
      <Button onClick={() => say('Memo exported (demo)')}>Download PDF</Button>
      <Button
        kind="primary"
        disabled={viewOnly}
        title={viewOnly ? 'Your role has view-only access to this action.' : undefined}
        onClick={() => say('Routed to both reviewers for signature (demo)')}
      >
        Send for signature
      </Button>
    </>
  );
}
