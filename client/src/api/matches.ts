import api from './axios';
import { Match, MatchingResult } from '../types/match';
import { ApiResponse } from '../types';

export interface RunMatchingParams {
  eventId: string;
  threshold?: number;
  topN?: number;
}

/**
 * Run face matching for the authenticated customer against an event
 */
export const runMatching = async (params: RunMatchingParams): Promise<MatchingResult> => {
  const { eventId, threshold, topN } = params;

  const queryParams = new URLSearchParams();
  if (threshold !== undefined) queryParams.append('threshold', threshold.toString());
  if (topN !== undefined) queryParams.append('topN', topN.toString());

  const url = `/matches/run/${eventId}${
    queryParams.toString() ? `?${queryParams.toString()}` : ''
  }`;

  const response = await api.post<ApiResponse<MatchingResult>>(url, {});

  return response.data.data!;
};

/**
 * Get all matches for the authenticated customer
 */
export const getMyMatches = async (options?: {
  eventId?: string;
  includeHidden?: boolean;
}): Promise<Match[]> => {
  const endpoint = options?.eventId
    ? `/matches/event/${options.eventId}`
    : '/matches';

  const queryParams = new URLSearchParams();
  if (options?.includeHidden) {
    queryParams.append('includeHidden', 'true');
  }

  const url = `${endpoint}${
    queryParams.toString() ? `?${queryParams.toString()}` : ''
  }`;

  const response = await api.get<ApiResponse<Match[]>>(url);

  return response.data.data!;
};

/**
 * Hide a match (mark as incorrect)
 */
export const hideMatch = async (matchId: string): Promise<void> => {
  await api.patch(`/matches/${matchId}/hide`, {});
};

/**
 * Unhide a match
 */
export const unhideMatch = async (matchId: string): Promise<void> => {
  await api.patch(`/matches/${matchId}/unhide`, {});
};
