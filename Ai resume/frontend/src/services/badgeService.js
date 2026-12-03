import axios from 'axios';
import api, { API_BASE_URL } from './api';

export const badgeService = {
  /**
   * Fetch real-time 80% threshold status and active badge for the candidate
   */
  async getCandidateBadgeStatus() {
    const response = await api.get('/candidate/badges/status');
    return response.data;
  },

  /**
   * Fetch all verified badges for the current candidate
   */
  async getCandidateBadges() {
    const response = await api.get('/candidate/badges');
    return response.data;
  },

  /**
   * Public verification check (no auth header, safe for external public visitors)
   */
  async getPublicBadgeVerification(badgeId) {
    try {
      const response = await axios.get(`${API_BASE_URL}/public/verify/${encodeURIComponent(badgeId)}`);
      return response.data;
    } catch {
      const fallbackResponse = await axios.get(`${API_BASE_URL}/public/verify-badge/${encodeURIComponent(badgeId)}`);
      return fallbackResponse.data;
    }
  },

  /**
   * Claim demo verified badge for immediate testing
   */
  async claimSampleBadge() {
    const response = await api.post('/candidate/badges/claim-test-badge');
    return response.data;
  },
};
