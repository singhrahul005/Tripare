import { ApplicationFailure } from '@temporalio/common';
import { Client, WorkflowIdConflictPolicy, WorkflowIdReusePolicy } from '@temporalio/client';
import { DependencyUnavailableError, SuppliersUnavailableError } from '../../application/errors';
import type { HotelSearchOrchestrator } from '../../application/ports';
import { hotelSearchWorkflow } from '../../workflows/hotel-search.workflow';
import type { AppLogger } from '../logger';

const WORKFLOW_EXECUTION_TIMEOUT = '30 seconds';

export class TemporalHotelSearch implements HotelSearchOrchestrator {
  constructor(
    private readonly client: Client,
    private readonly taskQueue: string,
    private readonly logger: AppLogger,
  ) {}

  async run(city: string): Promise<void> {
    const workflowId = `hotel-search:${city}`;
    try {
      const handle = await this.client.workflow.start(hotelSearchWorkflow, {
        taskQueue: this.taskQueue,
        workflowId,
        args: [city],
        workflowIdConflictPolicy: WorkflowIdConflictPolicy.USE_EXISTING,
        workflowIdReusePolicy: WorkflowIdReusePolicy.ALLOW_DUPLICATE,
        workflowExecutionTimeout: WORKFLOW_EXECUTION_TIMEOUT,
      });
      await handle.result();
    } catch (error) {
      if (isBothSuppliersFailed(error)) {
        throw new SuppliersUnavailableError(city);
      }
      this.logger.error({ err: error, city, workflowId }, 'hotel search workflow failed');
      throw new DependencyUnavailableError('Hotel search workflow failed');
    }
  }
}

function isBothSuppliersFailed(error: unknown): boolean {
  const seen = new Set<unknown>();
  let current: unknown = error;

  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current);
    if (current instanceof ApplicationFailure && current.type === 'BothSuppliersFailed') {
      return true;
    }
    current = 'cause' in current ? (current as { cause?: unknown }).cause : undefined;
  }

  return false;
}
