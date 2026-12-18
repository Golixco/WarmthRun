import { LocalStubApiClient, type ApiClient } from '../../services/api/ApiClient';
import { AwsSyncService } from '../../services/api/AwsSyncService';
import { RemoteAwsApiClient } from '../../services/api/RemoteAwsApiClient';
import { LeaderboardService } from '../../services/leaderboard/LeaderboardService';
import { AudioManager } from './AudioManager';
import { SaveManager } from './SaveManager';

export interface AppServices {
  saveManager: SaveManager;
  audioManager: AudioManager;
  apiClient: ApiClient;
  leaderboardService: LeaderboardService;
  awsSyncService: AwsSyncService;
}

let cachedServices: AppServices | null = null;

function resolveApiClient(): ApiClient {
  const rawUrl =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_API_BASE_URL?.trim()
      : undefined;

  if (rawUrl && /^https?:\/\//i.test(rawUrl)) {
    return new RemoteAwsApiClient(rawUrl);
  }
  return new LocalStubApiClient();
}

export function getAppServices(): AppServices {
  if (!cachedServices) {
    const saveManager = new SaveManager();
    const audioManager = new AudioManager(saveManager);
    const apiClient = resolveApiClient();
    const leaderboardService = new LeaderboardService(undefined, apiClient);
    const awsSyncService = new AwsSyncService(apiClient);
    cachedServices = {
      saveManager,
      audioManager,
      apiClient,
      leaderboardService,
      awsSyncService,
    };
  }
  return cachedServices;
}
