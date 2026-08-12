import axiosClient from './axiosClient';

export const createBarterRequestRequest = (payload) =>
  axiosClient.post('/barter-requests', payload).then((res) => res.data);

export const listBarterRequestsRequest = (params) =>
  axiosClient.get('/barter-requests', { params }).then((res) => res.data);

export const getBarterDashboardRequest = () =>
  axiosClient.get('/barter-requests/dashboard').then((res) => res.data);

export const getBarterRequestRequest = (id) =>
  axiosClient.get(`/barter-requests/${id}`).then((res) => res.data);

export const acceptBarterRequestRequest = (id) =>
  axiosClient.patch(`/barter-requests/${id}/accept`).then((res) => res.data);

export const rejectBarterRequestRequest = (id) =>
  axiosClient.patch(`/barter-requests/${id}/reject`).then((res) => res.data);

export const cancelBarterRequestRequest = (id) =>
  axiosClient.patch(`/barter-requests/${id}/cancel`).then((res) => res.data);

export const counterBarterRequestRequest = (id, payload) =>
  axiosClient.post(`/barter-requests/${id}/counter`, payload).then((res) => res.data);

export const completeBarterRequestRequest = (id) =>
  axiosClient.patch(`/barter-requests/${id}/complete`).then((res) => res.data);
