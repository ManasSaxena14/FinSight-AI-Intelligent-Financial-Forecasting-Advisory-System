import apiClient from './client';

export const premiumService = {
  createGoal: async (payload) => (await apiClient.post('/premium/goals', payload)).data,
  getGoals: async () => (await apiClient.get('/premium/goals')).data,
  deleteGoal: async (goalId) => (await apiClient.delete(`/premium/goals/${goalId}`)).data,
  contributeToGoal: async (goalId, amount) => (await apiClient.put(`/premium/goals/${goalId}/contribute`, { amount })).data,

  analyzeScenario: async (payload) => (await apiClient.post('/premium/scenario', payload)).data,

  /** AI narration of the user's ML results ({ reply, source }). */
  getMonthlySummary: async () => (await apiClient.post('/premium/summary', { message: 'summary' })).data,

  getNotifications: async () => (await apiClient.get('/premium/notifications')).data,
};
