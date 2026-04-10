import axios from 'axios';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const api = axios.create({
  baseURL: API,
  headers: { 'Content-Type': 'application/json' },
});

// ─── Prompts ───
export const fetchPrompts = (params = {}) => api.get('/prompts', { params }).then(r => r.data);
export const fetchPrompt = (id) => api.get(`/prompts/${id}`).then(r => r.data);
export const createPrompt = (data) => api.post('/prompts', data).then(r => r.data);
export const updatePrompt = (id, data) => api.put(`/prompts/${id}`, data).then(r => r.data);
export const deletePrompt = (id) => api.delete(`/prompts/${id}`).then(r => r.data);
export const copyPrompt = (id) => api.post(`/prompts/${id}/copy`).then(r => r.data);
export const toggleFavorite = (id) => api.patch(`/prompts/${id}/favorite`).then(r => r.data);

// ─── Search ───
export const searchPrompts = (q) => api.get('/search', { params: { q } }).then(r => r.data);

// ─── Categories ───
export const fetchCategories = () => api.get('/categories').then(r => r.data);
export const createCategory = (data) => api.post('/categories', data).then(r => r.data);
export const updateCategory = (id, data) => api.put(`/categories/${id}`, data).then(r => r.data);
export const deleteCategory = (id) => api.delete(`/categories/${id}`).then(r => r.data);
export const reorderCategories = (items) => api.patch('/categories/reorder', { items }).then(r => r.data);

// ─── Tags ───
export const fetchTags = () => api.get('/tags').then(r => r.data);
export const createTag = (data) => api.post('/tags', data).then(r => r.data);
export const updateTag = (id, data) => api.put(`/tags/${id}`, data).then(r => r.data);
export const deleteTag = (id) => api.delete(`/tags/${id}`).then(r => r.data);

// ─── Variations ───
export const fetchVariations = (promptId) => api.get(`/prompts/${promptId}/variations`).then(r => r.data);
export const createVariation = (promptId, data) => api.post(`/prompts/${promptId}/variations`, data).then(r => r.data);
export const updateVariation = (id, data) => api.put(`/variations/${id}`, data).then(r => r.data);
export const deleteVariation = (id) => api.delete(`/variations/${id}`).then(r => r.data);

// ─── History ───
export const fetchHistory = (promptId) => api.get(`/prompts/${promptId}/history`).then(r => r.data);
export const restoreVersion = (promptId, historyId) => api.post(`/prompts/${promptId}/restore/${historyId}`).then(r => r.data);

// ─── Export/Import ───
export const exportAll = (format = 'json') => api.get(`/export/all`, { params: { format }, responseType: 'blob' }).then(r => r.data);
export const exportCategory = (catId, format = 'json') => api.get(`/export/category/${catId}`, { params: { format }, responseType: 'blob' }).then(r => r.data);
export const importData = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post('/import', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data);
};

// ─── Bulk Operations ───
export const bulkDeletePrompts = (ids) => api.post('/prompts/bulk/delete', { ids }).then(r => r.data);
export const bulkMovePrompts = (ids, category_id) => api.post('/prompts/bulk/move', { ids, category_id }).then(r => r.data);
export const bulkTagPrompts = (ids, tag_ids) => api.post('/prompts/bulk/tag', { ids, tag_ids }).then(r => r.data);
export const bulkFavoritePrompts = (ids) => api.post('/prompts/bulk/favorite', { ids }).then(r => r.data);

// ─── Stats ───
export const fetchStats = () => api.get('/stats').then(r => r.data);

// ─── Seed ───
export const seedData = () => api.post('/seed').then(r => r.data);

export default api;
