import axiosClient from './axiosClient';

/**
 * Thin wrappers around the skills endpoints, mirroring auth.api.js.
 * Components call these, never axios directly.
 */
export const getCategoriesRequest = () =>
  axiosClient.get('/skills/categories').then((res) => res.data);

export const browseSkillsRequest = (params) =>
  axiosClient.get('/skills', { params }).then((res) => res.data);

export const getSkillRequest = (id) =>
  axiosClient.get(`/skills/${id}`).then((res) => res.data);

export const createSkillRequest = (payload) =>
  axiosClient.post('/skills', payload).then((res) => res.data);

export const updateSkillRequest = (id, payload) =>
  axiosClient.patch(`/skills/${id}`, payload).then((res) => res.data);

export const deleteSkillRequest = (id) =>
  axiosClient.delete(`/skills/${id}`).then((res) => res.data);

export const getSkillsByUserRequest = (userId) =>
  axiosClient.get(`/skills/user/${userId}`).then((res) => res.data);
