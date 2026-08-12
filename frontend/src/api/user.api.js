import axiosClient from './axiosClient';

export const getMyDashboardRequest = () =>
  axiosClient.get('/users/me/dashboard').then((res) => res.data);

export const getUserRequest = (id) =>
  axiosClient.get(`/users/${id}`).then((res) => res.data);
