import axiosClient from './axiosClient';

export const listNotificationsRequest = (params) =>
  axiosClient.get('/notifications', { params }).then((res) => res.data);

export const getUnreadCountRequest = () =>
  axiosClient.get('/notifications/unread-count').then((res) => res.data);

export const markNotificationReadRequest = (id) =>
  axiosClient.patch(`/notifications/${id}/read`).then((res) => res.data);

export const markAllNotificationsReadRequest = () =>
  axiosClient.patch('/notifications/read-all').then((res) => res.data);
