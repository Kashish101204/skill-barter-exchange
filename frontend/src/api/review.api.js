import axiosClient from './axiosClient';

export const createReviewRequest = (payload) =>
  axiosClient.post('/reviews', payload).then((res) => res.data);

export const listReviewsForUserRequest = (userId, params) =>
  axiosClient.get(`/reviews/user/${userId}`, { params }).then((res) => res.data);
