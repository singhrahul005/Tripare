import type { Client } from '@temporalio/client';

export function createTemporalProbe(client: Client): { probe(): Promise<boolean> } {
  return {
    async probe() {
      try {
        await client.workflowService.getSystemInfo({});
        return true;
      } catch {
        return false;
      }
    },
  };
}
