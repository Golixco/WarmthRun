import type { SaveData } from '../../game/types';
import { LocalStubApiClient, type ApiClient } from './ApiClient';

export interface CloudSyncStatus {
  enabled: boolean;
  provider: 'offline-local' | 'aws';
  lastSyncedAtIso: string | null;
}

export class AwsSyncService {
  private readonly client: ApiClient;
  private lastSyncedAtIso: string | null = null;

  constructor(client: ApiClient = new LocalStubApiClient()) {
    this.client = client;
  }

  public getStatus(): CloudSyncStatus {
    return {
      enabled: this.client.mode === 'aws-remote',
      provider: this.client.mode === 'aws-remote' ? 'aws' : 'offline-local',
      lastSyncedAtIso: this.lastSyncedAtIso,
    };
  }

  public async pushSave(save: SaveData): Promise<CloudSyncStatus> {
    const res = await this.client.syncVolunteerSave(save);
    this.lastSyncedAtIso = res.syncedAtIso;
    return this.getStatus();
  }
}
